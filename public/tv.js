/* Pantalla de la tele. ES5: compatible con navegadores de teles Samsung antiguas. */
(function () {
  'use strict';
  var esc = R.esc, $ = function (id) { return document.getElementById(id); };
  var vista = $('vista'), capa = $('capa'), audio = $('audio');
  var st = null, con = null, finLocal = 0, ultimoHtml = '', faseAnterior = '', direccion = location.host;
  var sesion = null, viendo = null, clave = '', avisado = '', codigoTecleado = '';
  var SILENCIO = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';

  function escala() {
    var w = window.innerWidth, h = window.innerHeight;
    document.documentElement.style.fontSize = Math.max(7, Math.min(w / 96, h / 54)) + 'px';
  }
  window.addEventListener('resize', escala); escala();

  var x = new XMLHttpRequest();
  x.onload = function () { try { direccion = JSON.parse(x.responseText).url.replace(/^https?:\/\//, ''); pintar(); } catch (e) { /* se queda la actual */ } };
  x.open('GET', '/direccion'); x.send();

  // ---------- conexión ----------
  function abrirSala(m) {
    if (con) con.cerrar();
    con = R.conectar(function () { capaCerrar('red'); con.enviar(sesion || m); }, recibir, function () { capaPoner('red', '<h2>Reconectando…</h2><p>Se ha perdido la conexión con el servidor.</p>'); });
  }
  function recibir(m) {
    if (m.t === 'sala') {
      sesion = { t: 'ver', codigo: m.codigo, token: m.token };
      if (m.token) R.guardar('pantalla', { codigo: m.codigo, token: m.token });
    } else if (m.t === 'error') {
      R.guardar('pantalla', null); sesion = null; st = null; con.cerrar();
      audio.pause(); inicio(m.texto);
    } else if (m.t === 'resolver') resolver(m);
    else if (m.t === 'estado') {
      st = m;
      finLocal = m.restante ? Date.now() + m.restante : 0;
      efectos(); sonido(); pintar();
    }
  }
  function mandar(m) { if (con) con.enviar(m); }

  // Si Apple limita al servidor, pregunta la tele (JSONP oficial de iTunes)
  function resolver(m) {
    var n = 'cb' + String(m.id).slice(0, 12), s = document.createElement('script'), listo = false;
    function acabar(r) {
      if (listo) return; listo = true;
      try { delete window[n]; } catch (e) { window[n] = undefined; }
      if (s.parentNode) s.parentNode.removeChild(s);
      mandar({ t: 'resuelto', id: m.id, r: r });
    }
    if (!/^https:\/\/itunes\.apple\.com\//.test(m.url)) return acabar(null);
    window[n] = function (d) {
      acabar((d.results || []).map(function (r) {
        return { trackName: r.trackName, artistName: r.artistName, collectionName: r.collectionName, previewUrl: r.previewUrl, artworkUrl100: r.artworkUrl100, trackViewUrl: r.trackViewUrl };
      }));
    };
    s.onerror = function () { acabar(null); };
    s.src = m.url + '&callback=' + n;
    document.head.appendChild(s);
    setTimeout(function () { acabar(null); }, 8000);
  }

  // ---------- audio ----------
  function sonido() {
    var a = st.audio;
    if (!a) { if (!audio.paused) audio.pause(); clave = ''; return; }
    if (a.clave !== clave) { clave = a.clave; audio.src = a.url; audio.load(); }
    if (!a.suena) { if (!audio.paused) audio.pause(); return; }
    if ((st.fase === 'rebote' || st.fase === 'revelacion') && st.fase !== faseAnterior && (audio.ended || audio.currentTime > 18)) audio.currentTime = 0;
    if (audio.paused) tocar();
    else if (st.fase === 'arrancando') mandar({ t: 'sonando' });
  }
  function tocar() {
    var p = audio.play();
    if (p && p.catch) {
      p.catch(function (e) {
        if (e && e.name === 'NotAllowedError') {
          if (st && st.principal) mandar({ t: 'gesto' });
          capaPoner('gesto', '<h2>Falta el sonido</h2><button class="boton" data-a="gesto" data-foco="gesto">Activar el sonido</button><p>Pulsa OK en el mando</p>');
        }
      });
    }
  }
  audio.addEventListener('playing', function () {
    capaCerrar('gesto');
    if (st && st.fase === 'arrancando') mandar({ t: 'sonando' });
  });
  audio.addEventListener('error', function () {
    if (st && st.audio && clave) mandar({ t: 'audioError', clave: clave });
  });
  function desbloquear() {        // hay que aprovechar una pulsación para poder sonar después
    R.despertar();
    if (clave) return;
    audio.src = SILENCIO;
    var p = audio.play();
    if (p && p.catch) p.catch(function () {});
  }

  function efectos() {
    var k = st.ronda + st.fase + (st.turno ? st.turno.id : '');
    if (k === avisado) return;
    avisado = k;
    if (st.fase === 'respondiendo') R.son.pulsa();
    if (st.fase === 'rebote') R.son.rebote();
    if (st.fase === 'revelacion') {
      var ok = false;
      st.respuestas.forEach(function (r) { if (r.okT) ok = true; });
      if (ok) R.son.bien(); else R.son.mal();
    }
  }

  // ---------- capa de avisos ----------
  var capaQue = '';
  function capaPoner(que, html) {
    if (capaQue === 'red' && que !== 'red') return;
    capaQue = que; capa.innerHTML = '<div class="caja">' + html + '</div>'; capa.hidden = false; enfocar();
  }
  function capaCerrar(que) { if (capaQue === que) { capaQue = ''; capa.hidden = true; capa.innerHTML = ''; enfocar(); } }

  // ---------- pintado ----------
  function poner(html, lado, fase) {
    document.body.setAttribute('data-lado', lado);
    if (html === ultimoHtml) return;
    var act = document.activeElement, foco = act && act.getAttribute && act.getAttribute('data-foco');
    ultimoHtml = html;
    vista.className = fase !== faseAnterior ? 'entra' : '';
    vista.innerHTML = html;
    if (fase !== faseAnterior) { void vista.offsetWidth; foco = null; }
    faseAnterior = fase;
    if (!capaQue) enfocar(foco);
  }
  function enfocar(foco) {
    var caja = capa.hidden ? vista : capa;
    var b = (foco && caja.querySelector('[data-foco="' + foco + '"]')) || caja.querySelector('[data-primero]') || caja.querySelector('button:not([disabled])');
    if (b) b.focus();
  }
  function lista(equipo, puntos) {
    var h = '';
    st.jugadores.forEach(function (j) {
      if (j.equipo !== equipo) return;
      h += '<li class="' + (j.conectado ? '' : 'fuera') + '">' + esc(j.nombre) + (puntos && j.puntos ? ' <b>' + j.puntos + '</b>' : '') + '</li>';
    });
    return h;
  }
  function banda() {
    return '<div class="banda"><span class="pill">Ronda ' + st.ronda + ' de ' + st.total + '</span><span class="pill">Sala ' + st.codigo + '</span></div>';
  }
  function marcador(chico) {
    return ['azul', 'rojo'].map(function (e) {
      return '<section class="marca ' + e + (chico ? ' chico' : '') + '"><h2>' + R.EQ[e] + '</h2><div class="cifra">' + st.puntos[e] + '</div>' + (chico ? '' : '<ul>' + lista(e, true) + '</ul>') + '</section>';
    }).join('');
  }
  var barra = '<div class="tiempo"><i id="barra"></i></div>';

  function inicio(error) {
    st = null; clave = ''; avisado = '';
    var g = R.leer('pantalla');
    var h = '<div class="portada"><h1>Rebote</h1><p class="lema">Suena una canción. El primero que pulsa, responde.<br>Si falla, le rebota al otro equipo.</p>' +
      (error ? '<p class="error">' + esc(error) + '</p>' : '') +
      '<button class="boton" data-a="crear" data-foco="crear" data-primero>Crear sala</button>' +
      (g ? '<button class="boton sec" data-a="seguir" data-foco="seguir">Volver a la sala ' + esc(g.codigo) + '</button>' : '') +
      '<button class="boton sec" data-a="ver" data-foco="ver">Ver una sala en otra pantalla</button></div>';
    faseAnterior = 'x';
    poner(h, 'medio', 'inicio');
  }
  function teclado() {
    var h = '<div class="portada tecl"><h2>Código de la sala</h2><div class="codigo">' + (codigoTecleado + '····').slice(0, 4) + '</div><div class="teclas">';
    '1234567890'.split('').forEach(function (n) { h += '<button class="tecla" data-a="num" data-v="' + n + '" data-foco="n' + n + '">' + n + '</button>'; });
    h += '</div><button class="boton sec" data-a="borrar" data-foco="borrar">Borrar</button><button class="boton sec" data-a="inicio" data-foco="atras">Atrás</button></div>';
    poner(h, 'medio', 'teclado');
  }

  function pintar() {
    if (!st) return;
    var f = st.fase, h = '', lado = 'medio', t = st.turno;
    if (f === 'lobby') {
      var falta = R.faltaPara(st);
      ['azul', 'rojo'].forEach(function (e) {
        var l = lista(e);
        h += '<section class="marca ' + e + '"><h2>' + R.EQ[e] + '</h2><ul class="grande">' + (l || '<li class="vacio">Sin jugadores todavía</li>') + '</ul></section>';
      });
      h += '<div class="panel"><div class="unirse"><img alt="Código QR para entrar" src="/qr.svg?sala=' + st.codigo + '"><div><p>Entra con el móvil en</p><p class="url">' + esc(direccion) + '</p><p>y pon este código</p><div class="codigo">' + st.codigo + '</div></div></div>';
      if (st.principal) {
        h += R.ajustes(st) + '<button class="boton" data-a="empezar" data-foco="empezar" data-primero' + (falta ? ' disabled' : '') + '>Empezar partida</button>';
        h += '<p class="nota' + (st.aviso ? ' error' : '') + '">' + esc(st.aviso || falta || (st.sinPresentador ? 'En voz alta hace falta un presentador. Si no entra nadie, se responderá en el móvil.' : st.disponibles + ' canciones con estos filtros')) + '</p>';
      } else h += '<p class="nota">La partida se maneja desde la pantalla principal</p>';
      h += '</div>';
    } else if (f === 'preparados' || f === 'cambiando' || f === 'arrancando') {
      h = banda() + marcador() + '<div class="disco"><small>Ronda</small><strong>' + st.ronda + '</strong><span>¡Atentos!</span></div>';
    } else if (f === 'sonando') {
      h = banda() + marcador() + '<div class="disco suena"><div class="ondas"><i></i><i></i><i></i><i></i><i></i></div><strong id="seg"></strong><span>Está sonando</span></div><p class="pie">¡Pulsa en tu móvil!</p>';
    } else if (f === 'respondiendo' && t) {
      lado = t.equipo;
      h = banda() + '<div class="turno"><p>Ha pulsado</p><div class="nombre" style="font-size:' + tam(t.nombre) + 'rem">' + esc(t.nombre) + '</div><p>' + (t.voz ? 'Dilo en voz alta: título y artista' : 'Escribe el título y el artista en el móvil') + '</p>' + (st.dura ? barra : '') + '</div>' + marcador(true);
    } else if (f === 'rebote') {
      lado = st.soloEquipo;
      h = banda() + '<div class="turno"><p>Fallo. Ahora le toca al equipo ' + R.EQ[lado] + '</p><div class="nombre salta" style="font-size:15rem">¡Rebote!</div><p>El primero del equipo que pulse, responde' + (st.artistaDe ? '. El artista ya está acertado' : '') + '</p>' + barra + '</div>' + marcador(true);
    } else if (f === 'revelacion') {
      var c = st.cancion;
      h = banda() + marcador() + '<div class="ficha">' + (c.arte ? '<img alt="" src="' + esc(c.arte) + '">' : '') + '<div class="datos"><h2 style="font-size:' + (c.titulo.length > 26 ? 3.6 : 5) + 'rem">' + esc(c.titulo) + '</h2><p class="art">' + esc(c.artista) + '</p><p>' + c.anio + '</p></div><ul class="resp">';
      if (!st.respuestas.length) h += '<li>Nadie se ha llevado los puntos</li>';
      st.respuestas.forEach(function (r) {
        var texto = [r.textoT, r.textoA].filter(Boolean).join(' / ');
        h += '<li><b class="t ' + r.equipo + '">' + esc(r.nombre) + '</b> ' + R.detalle(r) + (texto && !(r.okT && r.okA) ? ' <em>«' + esc(texto) + '»</em>' : '') + ' <b class="mas">+' + r.suma + '</b></li>';
      });
      h += '</ul>' + (st.principal ? '<button class="boton" data-a="siguiente" data-foco="siguiente" data-primero>' + (st.ronda >= st.total ? 'Ver el resultado' : 'Siguiente canción') + '</button>' : '') + barra + '<p class="apple">Fragmento cortesía de iTunes</p></div>';
    } else if (f === 'final') {
      var g = R.ganador(st.puntos);
      lado = g || 'medio';
      var top = st.jugadores.slice().sort(function (a, b) { return b.puntos - a.puntos; }).slice(0, 5);
      h = '<div class="turno final"><p>' + (g ? 'Gana el equipo' : 'Se acabó y hay') + '</p><div class="nombre salta" style="font-size:16rem">' + (g ? R.EQ[g] : 'Empate') + '</div><div class="resultado"><span class="azul">' + st.puntos.azul + '</span><span class="rojo">' + st.puntos.rojo + '</span></div><ol>';
      top.forEach(function (j) { h += '<li><b>' + esc(j.nombre) + '</b> ' + j.puntos + (j.puntos === 1 ? ' punto' : ' puntos') + '</li>'; });
      h += '</ol>' + (st.principal ? '<div class="botones"><button class="boton" data-a="empezar" data-foco="revancha" data-primero>Revancha</button><button class="boton sec" data-a="lobby" data-foco="lobby">Cambiar equipos o ajustes</button></div>' : '') + '</div>';
    }
    poner(h, lado, f + st.ronda);
    reloj();
  }
  function tam(n) { return Math.max(8, Math.min(18, 130 / Math.max(6, n.length))); }

  function reloj() {
    if (!st) return;
    var r = finLocal ? Math.max(0, finLocal - Date.now()) : 0, b = $('barra'), s = $('seg');
    if (b && st.dura) b.style.width = (100 * r / st.dura) + '%';
    if (s) s.textContent = Math.ceil(r / 1000);
  }
  setInterval(reloj, 200);

  // ---------- botones y mando ----------
  function accion(b) {
    var a = b.getAttribute('data-a');
    desbloquear();
    if (a === 'crear') { sesion = null; abrirSala({ t: 'crear' }); }
    else if (a === 'seguir') { var g = R.leer('pantalla'); sesion = null; abrirSala({ t: 'ver', codigo: g.codigo, token: g.token }); }
    else if (a === 'ver') { codigoTecleado = ''; teclado(); }
    else if (a === 'inicio') inicio();
    else if (a === 'borrar') { codigoTecleado = codigoTecleado.slice(0, -1); teclado(); }
    else if (a === 'num') {
      codigoTecleado += b.getAttribute('data-v');
      teclado();
      if (codigoTecleado.length === 4) { sesion = null; abrirSala({ t: 'ver', codigo: codigoTecleado }); }
    } else if (a === 'gesto') { capaCerrar('gesto'); if (st && st.audio && st.audio.suena) tocar(); }
    else if (a === 'ajuste') R.mandarAjuste(con, b);
    else mandar({ t: a });
  }
  document.addEventListener('click', function (e) {
    var b = e.target;
    while (b && b !== document && !(b.getAttribute && b.getAttribute('data-a'))) b = b.parentNode;
    if (b && b !== document && !b.disabled) accion(b);
  });

  function mover(dx, dy) {        // foco con las flechas del mando
    var caja = capa.hidden ? vista : capa, bs = caja.querySelectorAll('button:not([disabled])'), act = document.activeElement;
    if (!bs.length) return;
    if (!act || !caja.contains(act)) { enfocar(); return; }
    var o = act.getBoundingClientRect(), ox = o.left + o.width / 2, oy = o.top + o.height / 2, mejor = null, min = 1e9;
    for (var i = 0; i < bs.length; i++) {
      if (bs[i] === act) continue;
      var r = bs[i].getBoundingClientRect(), x = r.left + r.width / 2 - ox, y = r.top + r.height / 2 - oy;
      var av = dx ? x * dx : y * dy, lat = dx ? Math.abs(y) : Math.abs(x);
      if (av < 8 || (dx && lat > o.height)) continue;
      var d = av + lat * (dx ? 3 : 0.4) + (dy ? av * 2 : 0);
      if (d < min) { min = d; mejor = bs[i]; }
    }
    if (mejor) mejor.focus();
  }
  document.addEventListener('keydown', function (e) {
    var k = e.keyCode;
    if (k === 37) mover(-1, 0); else if (k === 39) mover(1, 0); else if (k === 38) mover(0, -1); else if (k === 40) mover(0, 1);
    else if (k === 10009) { if (!st && document.querySelector('.tecl')) inicio(); else history.back(); }
    else return;
    e.preventDefault();
  });

  viendo = /[?&]ver=(\d{4})/.exec(location.search);
  inicio();
  if (viendo) abrirSala({ t: 'ver', codigo: viendo[1] });
  else {
    var previa = R.leer('pantalla'), recarga = false;
    try { recarga = sessionStorage.getItem('rebote_viva') === '1'; sessionStorage.setItem('rebote_viva', '1'); } catch (e) { /* nada */ }
    if (previa && recarga) abrirSala({ t: 'ver', codigo: previa.codigo, token: previa.token });
  }
})();
