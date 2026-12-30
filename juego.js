'use strict';
// Reglas del juego. Toda la partida se decide aquí, en el servidor: el primero que llega, gana el pulsador.
const crypto = require('crypto');
const CANCIONES = require('./canciones');
const itunes = require('./itunes');
const { aciertaTitulo, aciertaArtista } = require('./comparar');

const V = +process.env.VELOCIDAD || 1;     // solo para acelerar las pruebas
const T = {
  preparados: 3000, audio: 12000, cancion: 30000, gracia: 0,
  escribir: 30000, rebote: 15000, revelacion: 11000,
};
Object.keys(T).forEach((k) => { T[k] = Math.round(T[k] / V); });
const PUNTOS = { titulo: 2, artista: 1 };
const DECADAS = [1970, 1980, 1990, 2000, 2010, 2020];
const RONDAS = [10, 15, 20];
const MAX_JUGADORES = 40;
const otro = (e) => (e === 'azul' ? 'rojo' : 'azul');
const ficha = () => crypto.randomBytes(12).toString('hex');
const limpiar = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

const salas = new Map();

function codigoNuevo() {
  for (;;) {
    const c = String(crypto.randomInt(1000, 10000));
    if (!salas.has(c)) return c;
  }
}

class Sala {
  constructor() {
    this.codigo = codigoNuevo();
    this.token = ficha();
    this.pantallas = [];          // {ws, principal}
    this.jugadores = [];          // {id, token, nombre, equipo, ws, puntos, titulos, artistas}
    this.presentador = null;      // {token, nombre, ws}
    this.ajustes = { rondas: 10, decadas: DECADAS.slice(), idioma: 'todos', modo: 'escribir' };
    this.puntos = { azul: 0, rojo: 0 };
    this.fase = 'lobby';
    this.ronda = 0;
    this.usadas = new Set();
    this.peticiones = new Map();
    this.uso = Date.now();
    this.partida = 0;
    this.limpiarRonda();
    salas.set(this.codigo, this);
  }

  limpiarRonda() {
    this.cancion = null; this.audio = null; this.turno = null; this.rebotado = false;
    this.tituloDe = null; this.artistaDe = null; this.respuestas = []; this.soloEquipo = null;
  }

  // ---------- temporizador ----------
  poner(fase, ms, alAcabar) {
    clearTimeout(this.reloj);
    this.fase = fase;
    this.dura = ms || 0;
    this.fin = ms ? Date.now() + ms : 0;
    if (ms) {
      this.reloj = setTimeout(() => { try { alAcabar(); } catch (e) { console.error(e); } }, ms);
    }
    this.emitir();
  }

  // ---------- estado que ve cada uno ----------
  activos(equipo) { return this.jugadores.filter((j) => j.ws && (!equipo || j.equipo === equipo)); }
  lider() { return this.jugadores.find((j) => j.ws) || null; }
  pantalla() { return this.pantallas.find((p) => p.principal) || null; }

  estado() {
    const lider = this.lider();
    const visto = this.fase === 'revelacion' && this.cancion;
    const mostrar = (j) => ({ id: j.id, nombre: j.nombre, equipo: j.equipo, conectado: !!j.ws, lider: j === lider, puntos: j.puntos, titulos: j.titulos, artistas: j.artistas });
    return {
      t: 'estado', codigo: this.codigo, fase: this.fase, ronda: this.ronda, total: this.ajustes.rondas,
      ajustes: this.ajustes, disponibles: this.fase === 'lobby' ? this.bolsa().length : 0,
      puntos: this.puntos, jugadores: this.jugadores.map(mostrar),
      presentador: this.presentador && this.presentador.ws ? this.presentador.nombre : null,
      hayPantalla: !!this.pantalla(), sinPresentador: this.modoVoz() !== (this.ajustes.modo === 'voz'),
      turno: this.turno ? { id: this.turno.id, nombre: this.turno.nombre, equipo: this.turno.equipo, voz: this.modoVoz() } : null,
      soloEquipo: this.soloEquipo, artistaDe: this.artistaDe,
      restante: this.fin ? Math.max(0, this.fin - Date.now()) : 0, dura: this.dura,
      aviso: this.aviso || '',
      cancion: visto ? {
        titulo: this.cancion.titulo, artista: this.cancion.artista, anio: this.cancion.anio,
        arte: this.audio ? this.audio.arte : '', enlace: this.audio ? this.audio.enlace : '',
      } : null,
      respuestas: visto ? this.respuestas : [],
    };
  }

  emitir() {
    const base = this.estado();
    const suena = ['arrancando', 'sonando', 'rebote', 'revelacion'].includes(this.fase);
    this.pantallas.forEach((p) => enviar(p.ws, Object.assign({}, base, {
      principal: p.principal,
      audio: this.audio && this.cancion ? { url: this.audio.url, clave: this.partida + '-' + this.ronda + '-' + this.cancion.id, suena } : null,
    })));
    this.jugadores.forEach((j) => enviar(j.ws, Object.assign({}, base, { yo: { id: j.id, equipo: j.equipo, nombre: j.nombre, puede: this.puedePulsar(j) } })));
    if (this.presentador) {
      enviar(this.presentador.ws, Object.assign({}, base, {
        yo: { presentador: true, nombre: this.presentador.nombre },
        chuleta: this.cancion && this.fase !== 'lobby' && this.fase !== 'final' ? { titulo: this.cancion.titulo, artista: this.cancion.artista } : null,
      }));
    }
  }

  // ---------- canciones ----------
  bolsa() {
    const a = this.ajustes;
    return CANCIONES.filter((c) => a.decadas.includes(c.decada) && (a.idioma === 'todos' || a.idioma === c.idioma));
  }

  sacar() {
    let libres = this.bolsa().filter((c) => !this.usadas.has(c.id));
    if (!libres.length) {           // se han gastado todas: se vuelve a empezar
      this.bolsa().forEach((c) => this.usadas.delete(c.id));
      libres = this.bolsa();
    }
    // Primero se sortea la década, para que haya variedad aunque una tenga más canciones
    const decadas = [...new Set(libres.map((c) => c.decada))];
    const d = decadas[crypto.randomInt(decadas.length)];
    const grupo = libres.filter((c) => c.decada === d);
    const c = grupo[crypto.randomInt(grupo.length)];
    this.usadas.add(c.id);
    return c;
  }

  async conseguir() {
    let error;
    for (let i = 0; i < 8; i++) {
      const c = this.sacar();
      try {
        const f = await itunes.buscar(c, (url) => this.preguntarATele(url));
        if (f) return { cancion: c, audio: f };
      } catch (e) { error = e; if (i >= 2) break; }
    }
    throw error || new Error('no hay fragmentos');
  }

  preparar() {
    this.siguiente = this.conseguir();
    this.siguiente.catch(() => {});       // el error se atiende al usarla
  }

  preguntarATele(url) {
    const p = this.pantalla();
    if (!p) return Promise.reject(new Error('sin pantalla'));
    const id = ficha();
    return new Promise((ok, mal) => {
      const reloj = setTimeout(() => { this.peticiones.delete(id); mal(new Error('la tele no contestó')); }, 9000);
      this.peticiones.set(id, (r) => { clearTimeout(reloj); this.peticiones.delete(id); if (r) ok(r); else mal(new Error('la tele no llega a iTunes')); });
      enviar(p.ws, { t: 'resolver', id, url });
    });
  }

  // ---------- desarrollo de la partida ----------
  empezar() {
    if (this.fase !== 'lobby' && this.fase !== 'final') return;
    if (!this.pantalla() || !this.activos().length || !this.bolsa().length) return;
    this.partida++;
    this.puntos = { azul: 0, rojo: 0 };
    this.jugadores = this.jugadores.filter((j) => j.ws);
    this.jugadores.forEach((j) => { j.puntos = j.titulos = j.artistas = 0; });
    this.ronda = 0;
    this.aviso = '';
    this.preparar();
    this.nuevaRonda();
  }

  nuevaRonda() {
    if (this.ronda >= this.ajustes.rondas) return this.terminar();
    this.ronda++;
    this.fallos = 0;
    return this.cargar();
  }

  async cargar() {
    const partida = this.partida;
    this.limpiarRonda();
    this.poner('preparados');
    const minimo = new Promise((r) => setTimeout(r, T.preparados));
    let s;
    try {
      s = await (this.siguiente || this.conseguir());
    } catch (e) {
      if (partida !== this.partida || this.fase !== 'preparados') return;
      console.error('Sin canciones:', e.message);
      this.volver('No he podido conseguir canciones de iTunes. Comprueba la conexión y vuelve a empezar en un minuto.');
      return;
    }
    if (partida !== this.partida || this.fase !== 'preparados') return;
    this.siguiente = null;
    this.cancion = s.cancion; this.audio = s.audio;
    this.emitir();                              // la tele va precargando
    await minimo;
    if (partida !== this.partida || this.fase !== 'preparados' || this.cancion !== s.cancion) return;
    this.preparar();
    this.arrancar();
  }

  arrancar() {
    // Los pulsadores se abren cuando la tele confirma que el audio ya suena
    this.poner('arrancando', T.audio, () => {
      if (!this.pantalla()) return this.arrancar();
      return this.audioError();
    });
  }

  sonando() {
    if (this.fase !== 'arrancando') return;
    this.aviso = '';
    this.poner('sonando', T.cancion + T.gracia, () => this.revelar());
  }

  audioError() {
    if (this.fase !== 'arrancando' && this.fase !== 'preparados') return;
    this.fallos++;
    if (this.cancion) itunes.olvidar(this.cancion.id);
    if (this.fallos >= 4) return this.volver('La tele no consigue reproducir el audio. Recarga la página y prueba otra vez.');
    this.poner('cambiando');
    return this.cargar();
  }

  esperarGesto() {                              // el navegador pide pulsar OK antes de sonar
    if (this.fase === 'arrancando') this.poner('arrancando');
  }

  puedePulsar(j) {
    if (this.fase === 'sonando') return true;
    return this.fase === 'rebote' && j.equipo === this.soloEquipo;
  }

  modoVoz() { return this.ajustes.modo === 'voz' && !!(this.presentador && this.presentador.ws); }

  pulsar(j, ronda) {
    if (ronda !== this.ronda || !this.puedePulsar(j)) return;
    this.turno = j;
    this.esperarRespuesta();
  }

  esperarRespuesta() {
    if (this.modoVoz()) this.poner('respondiendo');           // decide el presentador, sin prisa
    else this.poner('respondiendo', T.escribir, () => this.valorar({ textoT: '', textoA: '' }));
  }

  responder(j, titulo, artista) {
    if (this.fase !== 'respondiendo' || this.turno !== j || this.modoVoz()) return;
    this.valorar({ textoT: limpiar(titulo, 80), textoA: limpiar(artista, 80) });
  }

  juzgar(okT, okA) {
    if (this.fase !== 'respondiendo' || !this.modoVoz()) return;
    this.valorar({ okT: !!okT, okA: !!okA });
  }

  valorar(r) {
    const j = this.turno, c = this.cancion;
    const okT = 'okT' in r ? r.okT : aciertaTitulo(r.textoT, c);
    const okA = !this.artistaDe && ('okA' in r ? r.okA : aciertaArtista(r.textoA, c));
    let suma = 0;
    if (okT) { suma += PUNTOS.titulo; this.tituloDe = j.equipo; j.titulos++; }
    if (okA) { suma += PUNTOS.artista; this.artistaDe = j.equipo; j.artistas++; }
    this.puntos[j.equipo] += suma;
    j.puntos += suma;
    this.respuestas.push({ nombre: j.nombre, equipo: j.equipo, textoT: r.textoT || '', textoA: r.textoA || '', okT, okA, suma });
    this.turno = null;
    const rival = otro(j.equipo);
    if (!okT && !this.rebotado && this.activos(rival).length) {
      this.rebotado = true;
      this.soloEquipo = rival;
      this.poner('rebote', T.rebote, () => this.revelar());
    } else this.revelar();
  }

  revelar() {
    this.turno = null; this.soloEquipo = null;
    this.poner('revelacion', T.revelacion, () => this.nuevaRonda());
  }

  terminar() {
    this.limpiarRonda();
    this.siguiente = null;
    this.poner('final');
  }

  volver(aviso) {
    this.partida++;
    this.aviso = aviso || '';
    this.siguiente = null;
    this.limpiarRonda();
    this.ronda = 0;
    this.puntos = { azul: 0, rojo: 0 };
    this.poner('lobby');
  }

  ajustar(m) {
    if (this.fase !== 'lobby') return;
    const a = this.ajustes;
    if (RONDAS.includes(m.rondas)) a.rondas = m.rondas;
    if (['todos', 'es', 'int'].includes(m.idioma)) a.idioma = m.idioma;
    if (['escribir', 'voz'].includes(m.modo)) a.modo = m.modo;
    if (DECADAS.includes(m.decada)) {
      const quedan = a.decadas.includes(m.decada) ? a.decadas.filter((d) => d !== m.decada) : a.decadas.concat(m.decada).sort();
      if (quedan.length) a.decadas = quedan;   // siempre queda al menos una
    }
    this.aviso = '';
    this.emitir();
  }

  // ---------- entradas y salidas ----------
  entrar(ws, m) {
    const viejo = m.token && this.jugadores.find((j) => j.token === m.token);
    if (viejo) {
      if (viejo.ws && viejo.ws !== ws) { enviar(viejo.ws, { t: 'sustituido' }); viejo.ws.rol = null; }
      viejo.ws = ws;
      return this.dentro(ws, viejo, 'jugador');
    }
    if (m.token && this.presentador && this.presentador.token === m.token) {
      this.presentador.ws = ws;
      return this.dentro(ws, this.presentador, 'presentador');
    }
    if (m.solo) return enviar(ws, { t: 'error', que: 'fuera', texto: 'Vuelve a entrar en la sala.' });
    const nombre = limpiar(m.nombre, 14);
    if (!nombre) return enviar(ws, { t: 'error', texto: 'Escribe tu nombre.' });
    if (m.equipo === 'presentador') {
      if (this.presentador && this.presentador.ws) return enviar(ws, { t: 'error', texto: 'Ya hay un presentador en esta sala.' });
      this.presentador = { token: ficha(), nombre, ws };
      if (this.fase === 'lobby') this.ajustes.modo = 'voz';
      return this.dentro(ws, this.presentador, 'presentador');
    }
    if (m.equipo !== 'azul' && m.equipo !== 'rojo') return enviar(ws, { t: 'error', texto: 'Elige equipo.' });
    if (this.jugadores.length >= MAX_JUGADORES) return enviar(ws, { t: 'error', texto: 'La sala está llena.' });
    let n = nombre, i = 2;
    while (this.jugadores.some((j) => j.nombre.toLowerCase() === n.toLowerCase())) n = nombre.slice(0, 12) + ' ' + i++;
    const j = { id: ficha().slice(0, 8), token: ficha(), nombre: n, equipo: m.equipo, ws, puntos: 0, titulos: 0, artistas: 0 };
    this.jugadores.push(j);
    return this.dentro(ws, j, 'jugador');
  }

  dentro(ws, quien, rol) {
    ws.sala = this; ws.rol = rol; ws.quien = quien;
    enviar(ws, { t: 'dentro', codigo: this.codigo, token: quien.token });
    this.emitir();
  }

  ver(ws, token) {
    ws.sala = this; ws.rol = 'pantalla';
    const principal = token === this.token;
    if (principal) this.pantallas.forEach((p) => { p.principal = false; });
    this.pantallas.push({ ws, principal });
    ws.manda = principal;
    enviar(ws, { t: 'sala', codigo: this.codigo, token: principal ? this.token : '' });
    this.emitir();
  }

  salir(ws) {
    if (ws.rol === 'pantalla') this.pantallas = this.pantallas.filter((p) => p.ws !== ws);
    if (ws.quien && ws.quien.ws === ws) {
      ws.quien.ws = null;
      if (this.fase === 'lobby' && ws.rol === 'jugador') {   // en la sala de espera, si no vuelve, se quita
        const j = ws.quien;
        setTimeout(() => {
          if (!j.ws && this.fase === 'lobby') { this.jugadores = this.jugadores.filter((x) => x !== j); this.emitir(); }
        }, 60000).unref();
      }
      if (ws.rol === 'presentador' && this.fase === 'respondiendo') this.esperarRespuesta();
    }
    this.uso = Date.now();
    this.emitir();
  }

  mensaje(ws, m) {
    this.uso = Date.now();
    const j = ws.rol === 'jugador' ? ws.quien : null;
    const manda = ws.manda || ws.rol === 'presentador' || (j && j === this.lider());
    switch (m.t) {
      case 'pulsar': if (j) this.pulsar(j, m.ronda); break;
      case 'responder': if (j) this.responder(j, m.titulo, m.artista); break;
      case 'juez': if (ws.rol === 'presentador') this.juzgar(m.titulo, m.artista); break;
      case 'equipo':
        if (j && this.fase === 'lobby' && (m.equipo === 'azul' || m.equipo === 'rojo')) { j.equipo = m.equipo; this.emitir(); }
        break;
      case 'ajustes': if (manda) this.ajustar(m); break;
      case 'empezar': if (manda) this.empezar(); break;
      case 'siguiente': if (manda && this.fase === 'revelacion') this.nuevaRonda(); break;
      case 'saltar': if (manda && (this.fase === 'sonando' || this.fase === 'rebote')) this.revelar(); break;
      case 'lobby': if (manda && this.fase !== 'lobby') this.volver(); break;
      case 'sonando': if (ws.manda) this.sonando(); break;
      case 'audioError': if (ws.manda && this.cancion && m.clave && m.clave.endsWith(this.cancion.id)) this.audioError(); break;
      case 'gesto': if (ws.manda) this.esperarGesto(); break;
      case 'resuelto': { const f = ws.manda && this.peticiones.get(m.id); if (f) f(Array.isArray(m.r) ? m.r : null); break; }
      default:
    }
  }
}

function enviar(ws, m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }

setInterval(() => {               // borra salas abandonadas
  const ahora = Date.now();
  salas.forEach((s, c) => {
    const vacia = !s.pantallas.length && !s.activos().length;
    if (ahora - s.uso > (vacia ? 20 * 60e3 : 4 * 3600e3)) { clearTimeout(s.reloj); s.partida++; salas.delete(c); }
  });
}, 60000).unref();

module.exports = { Sala, salas, enviar };
