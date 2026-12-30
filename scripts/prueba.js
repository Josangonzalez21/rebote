'use strict';
// npm test: juega partidas completas con una tele y varios móviles simulados.
const assert = require('assert');
const { spawn } = require('child_process');
const path = require('path');
const WebSocket = require('ws');
const canciones = require('../canciones');
const { aciertaTitulo, aciertaArtista } = require('../comparar');
const { elegir } = require('../itunes');

const P = 4100 + Math.floor(Math.random() * 500), PI = P + 600;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
function cliente() {
  const c = { st: null, msgs: [], ws: new WebSocket(`ws://localhost:${P}/ws`) };
  c.enviar = (m) => c.ws.send(JSON.stringify(m));
  c.ws.on('message', (d) => {
    const m = JSON.parse(d); c.msgs.push(m);
    if (m.t === 'estado') { c.st = m; if (c.alEstado) c.alEstado(m); }
  });
  c.hasta = async (f, que) => {
    for (let i = 0; i < 800; i++) { if (c.st && f(c.st)) return c.st; await dormir(5); }
    throw new Error('No llegó: ' + que + ' (fase ' + (c.st && c.st.fase) + ')');
  };
  c.lista = new Promise((r) => c.ws.on('open', r));
  return c;
}
async function tele() {
  const t = cliente(); await t.lista;
  t.alEstado = (m) => { if (m.fase === 'arrancando' && !t.muda) t.enviar({ t: 'sonando' }); };
  t.enviar({ t: 'crear' }); await t.hasta((s) => s.fase === 'lobby', 'sala');
  return t;
}
async function movil(codigo, nombre, equipo) {
  const c = cliente(); await c.lista;
  c.enviar({ t: 'entrar', codigo, nombre, equipo }); await c.hasta(() => true, 'entrada');
  c.token = c.msgs.find((m) => m.t === 'dentro').token;
  return c;
}
const actual = (t) => canciones.find((c) => t.st.audio.clave.endsWith('-' + c.id));

(async () => {
  // --- respuestas escritas ---
  const c = (t) => canciones.find((x) => x.titulo === t);
  const si = [['billy jean', 'Billie Jean'], ['corazon partio', 'Corazón partío'], ['sufre mamon', 'Devuélveme a mi chica'], ['dont you forget about me', "Don't You (Forget About Me)"],
    ['dont you', "Don't You (Forget About Me)"], ['ymca', 'Y.M.C.A.'], ['bohemian rapsody', 'Bohemian Rhapsody'], ['LA CAMISA NEGRA', 'La camisa negra'], ['19 dias y 500 noches', '19 días y 500 noches'], ['equis', 'X']];
  si.forEach(([r, t]) => assert(aciertaTitulo(r, c(t)), r + ' debería valer'));
  [['billie', 'Billie Jean'], ['', 'Libre'], ['thriller', 'Billie Jean'], ['noelia', 'Libre'], ['bad', 'bad guy']].forEach(([r, t]) => assert(!aciertaTitulo(r, c(t)), r + ' no debería valer'));
  assert(aciertaArtista('jackson', c('Billie Jean')) && aciertaArtista('bruno mars', c('Uptown Funk')) && aciertaArtista('guns and roses', c("Sweet Child O' Mine")) && !aciertaArtista('madonna', c('Billie Jean')));
  canciones.forEach((x) => { assert(aciertaTitulo(x.titulo, x), x.titulo); x.artistas.forEach((a) => assert(aciertaArtista(a, x), a)); });
  const r = (trackName, artistName) => ({ trackName, artistName, collectionName: '', previewUrl: 'https://audio-ssl.itunes.apple.com/' + encodeURIComponent(trackName) + '.m4a' });
  assert(elegir(c('Imagine'), [r('Imagine (Live)', 'John Lennon'), r('Imagine', 'Karaoke Star'), r('Imagine (Remastered 2010)', 'John Lennon')]).url.includes('Remastered'));
  assert.equal(elegir(c('Imagine'), [r('Imagine', 'Otro Cantante')]), null);
  assert.equal(elegir(c('Imagine'), [Object.assign(r('Imagine', 'John Lennon'), { previewUrl: 'https://malo.com/x.m4a' })]), null);
  for (const d of [1970, 1980, 1990, 2000, 2010, 2020]) for (const i of ['es', 'int']) assert(canciones.filter((x) => x.decada === d && x.idioma === i).length >= 20);
  console.log('✓ corrección de respuestas y elección de fragmentos');

  const falso = await require('./itunes-simulado')(PI);
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: P, ITUNES_URL: `http://localhost:${PI}`, VELOCIDAD: '20' }, stdio: ['ignore', 'ignore', 'inherit'] });
  try {
    for (let i = 0; i < 100; i++) { try { await fetch(`http://localhost:${P}/salud`); break; } catch (e) { await dormir(50); } }
    const t = await tele(), cod = t.st.codigo;
    const ana = await movil(cod, 'Ana', 'azul'), beto = await movil(cod, 'Beto', 'azul'), rosa = await movil(cod, 'Rosa', 'rojo');
    ana.enviar({ t: 'ajustes', idioma: 'es' }); [1970, 1990, 2000, 2010, 2020].forEach((d) => ana.enviar({ t: 'ajustes', decada: d }));
    rosa.enviar({ t: 'ajustes', rondas: 20 });                                  // no dirige: se ignora
    await t.hasta((s) => s.ajustes.decadas.length === 1 && s.ajustes.idioma === 'es', 'filtros');
    assert.equal(t.st.ajustes.rondas, 10);
    ana.enviar({ t: 'empezar' });

    // Ronda 1: pulsan los tres a la vez; solo entra uno
    await t.hasta((s) => s.fase === 'sonando' && s.ronda === 1, 'sonando');
    assert(!JSON.stringify(ana.st).includes(actual(t).titulo), 'el móvil no debe recibir la respuesta');
    assert(actual(t).decada === 1980 && actual(t).idioma === 'es');
    [rosa, ana, beto].forEach((j) => j.enviar({ t: 'pulsar', ronda: 1 }));
    await t.hasta((s) => s.fase === 'respondiendo', 'turno');
    await dormir(30);
    const primero = [ana, beto, rosa].find((j) => j.st.yo.id === t.st.turno.id);
    [ana, beto, rosa].filter((j) => j !== primero).forEach((j) => j.enviar({ t: 'responder', titulo: actual(t).titulo, artista: '' }));
    await dormir(30); assert.equal(t.st.fase, 'respondiendo');                  // los demás no pueden responder
    assert.equal(t.st.audio.suena, false);
    primero.enviar({ t: 'responder', titulo: actual(t).titulo, artista: actual(t).artista });
    await t.hasta((s) => s.fase === 'revelacion', 'revelación');
    assert.equal(t.st.puntos[primero.st.yo.equipo], 3);
    console.log('✓ primer pulsador bloquea al resto; título + artista = 3');

    // Ronda 2: falla título, acierta artista → rebote → el otro acierta el título
    let antes = { ...t.st.puntos }; t.enviar({ t: 'siguiente' });
    await t.hasta((s) => s.fase === 'sonando' && s.ronda === 2, 'ronda 2');
    ana.enviar({ t: 'pulsar', ronda: 2 }); await ana.hasta((s) => s.fase === 'respondiendo', 'turno');
    ana.enviar({ t: 'responder', titulo: 'zzzz', artista: actual(t).artistas[0] });
    await t.hasta((s) => s.fase === 'rebote' && s.soloEquipo === 'rojo', 'rebote');
    beto.enviar({ t: 'pulsar', ronda: 2 }); await dormir(40); assert.equal(t.st.fase, 'rebote');
    rosa.enviar({ t: 'pulsar', ronda: 2 }); await rosa.hasta((s) => s.fase === 'respondiendo', 'turno rebote');
    rosa.enviar({ t: 'responder', titulo: actual(t).titulo, artista: actual(t).artista });
    await t.hasta((s) => s.fase === 'revelacion', 'revelación 2');
    assert.deepEqual([t.st.puntos.azul - antes.azul, t.st.puntos.rojo - antes.rojo], [1, 2]);
    console.log('✓ rebote al otro equipo; el artista no se puntúa dos veces');

    // Ronda 3: fallan los dos. Ronda 4: se cae el que responde y vuelve. Ronda 5: nadie pulsa
    antes = { ...t.st.puntos }; t.enviar({ t: 'siguiente' });
    await t.hasta((s) => s.fase === 'sonando' && s.ronda === 3, 'ronda 3');
    rosa.enviar({ t: 'pulsar', ronda: 3 }); await rosa.hasta((s) => s.fase === 'respondiendo', '');
    rosa.enviar({ t: 'responder', titulo: 'no', artista: 'no' }); await t.hasta((s) => s.fase === 'rebote' && s.soloEquipo === 'azul', 'rebote azul');
    ana.enviar({ t: 'pulsar', ronda: 3 }); await ana.hasta((s) => s.fase === 'respondiendo', '');
    ana.enviar({ t: 'responder', titulo: 'no', artista: 'no' }); await t.hasta((s) => s.fase === 'revelacion', '');
    assert.deepEqual(t.st.puntos, antes);
    t.enviar({ t: 'siguiente' }); await t.hasta((s) => s.fase === 'sonando' && s.ronda === 4, 'ronda 4');
    beto.enviar({ t: 'pulsar', ronda: 4 }); await t.hasta((s) => s.fase === 'respondiendo', '');
    beto.ws.close();
    const beto2 = cliente(); await beto2.lista; beto2.enviar({ t: 'entrar', codigo: cod, token: beto.token, solo: true });
    await beto2.hasta((s) => s.turno && s.turno.id === s.yo.id, 'vuelve con su turno');
    beto2.enviar({ t: 'responder', titulo: actual(t).titulo, artista: '' }); await t.hasta((s) => s.fase === 'revelacion', '');
    assert.equal(t.st.puntos.azul - antes.azul, 2);
    t.enviar({ t: 'siguiente' }); await t.hasta((s) => s.fase === 'sonando' && s.ronda === 5, 'ronda 5');
    await t.hasta((s) => s.fase === 'revelacion' && s.ronda === 5, 'tiempo agotado');
    console.log('✓ doble fallo, reconexión con el turno y tiempo agotado');

    // Audio que falla: cambia de canción sin gastar ronda
    t.muda = true; t.enviar({ t: 'siguiente' }); await t.hasta((s) => s.fase === 'arrancando' && s.ronda === 6, '');
    const mala = t.st.audio.clave; t.enviar({ t: 'audioError', clave: mala });
    await t.hasta((s) => s.fase === 'arrancando' && s.audio.clave !== mala && s.ronda === 6, 'cambio de canción');
    t.muda = false; t.enviar({ t: 'sonando' });
    // El resto, solas hasta el final
    await t.hasta((s) => s.fase === 'sonando', ''); 
    for (let i = 6; i <= 10; i++) { await t.hasta((s) => s.fase === 'sonando' && s.ronda === i, 'ronda ' + i); t.enviar({ t: 'saltar' }); await t.hasta((s) => s.fase === 'revelacion', ''); t.enviar({ t: 'siguiente' }); }
    await t.hasta((s) => s.fase === 'final', 'final');
    t.enviar({ t: 'empezar' }); await t.hasta((s) => s.fase === 'sonando' && s.ronda === 1, 'revancha');
    assert.deepEqual(t.st.puntos, { azul: 0, rojo: 0 });
    console.log('✓ canción sin audio sustituida, final y revancha');

    // Presentador
    const t2 = await tele(), eva = await movil(t2.st.codigo, 'Eva', 'azul'), leo = await movil(t2.st.codigo, 'Leo', 'rojo'), pre = await movil(t2.st.codigo, 'Pepa', 'presentador');
    assert.equal(pre.st.ajustes.modo, 'voz');
    pre.enviar({ t: 'empezar' }); await t2.hasta((s) => s.fase === 'sonando', '');
    eva.enviar({ t: 'pulsar', ronda: 1 }); await pre.hasta((s) => s.fase === 'respondiendo' && s.turno.voz, '');
    assert.equal(pre.st.chuleta.titulo, actual(t2).titulo); assert(!eva.st.chuleta);
    eva.enviar({ t: 'juez', titulo: true, artista: true }); await dormir(30); assert.equal(t2.st.fase, 'respondiendo');
    pre.enviar({ t: 'juez', titulo: false, artista: false }); await t2.hasta((s) => s.fase === 'rebote', '');
    leo.enviar({ t: 'pulsar', ronda: 1 }); await pre.hasta((s) => s.fase === 'respondiendo', '');
    pre.enviar({ t: 'juez', titulo: true, artista: true }); await t2.hasta((s) => s.fase === 'revelacion', ''); assert.equal(t2.st.puntos.rojo, 3);
    console.log('✓ modo en voz alta con presentador');

    const malo = cliente(); await malo.lista; malo.enviar({ t: 'entrar', codigo: '0000', nombre: 'X', equipo: 'azul' }); malo.ws.send('basura');
    await dormir(50); assert.equal(malo.msgs[0].que, 'noexiste');
    for (const [ruta, tipo] of [['/tv', 'text/html'], ['/jugar', 'text/html'], ['/qr.svg?sala=1234', 'image/svg'], ['/f/titulo.woff2', 'font'], ['/icono.png', 'image/png'], ['/prueba', 'text/html']]) {
      const q = await fetch(`http://localhost:${P}${ruta}`); assert(q.ok && q.headers.get('content-type').startsWith(tipo), ruta);
    }
    assert.equal((await fetch(`http://localhost:${P}/../juego.js`)).status, 404);
    console.log('✓ páginas y errores\n\nTodo correcto.');
  } finally { srv.kill(); falso.close(); }
  process.exit(0);
})().catch((e) => { console.error('✗', e); process.exit(1); });
