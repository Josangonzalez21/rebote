/* Compartido por la tele y el móvil. JavaScript clásico (ES5) para que funcione en teles Samsung antiguas. */
var R = (function () {
  'use strict';
  var EQ = { azul: 'Azul', rojo: 'Rojo' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function leer(k) { try { return JSON.parse(localStorage.getItem('rebote_' + k)); } catch (e) { return null; } }
  function guardar(k, v) {
    try { if (v == null) localStorage.removeItem('rebote_' + k); else localStorage.setItem('rebote_' + k, JSON.stringify(v)); } catch (e) { /* modo privado */ }
  }

  // WebSocket que se reconecta solo
  function conectar(alAbrir, alMensaje, alCaer) {
    var ws = null, espera = 500, reloj = null, c = {};
    function abrir() {
      clearTimeout(reloj);
      var este = ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
      este.onopen = function () { espera = 500; alAbrir(); };
      este.onmessage = function (e) { if (este === ws) alMensaje(JSON.parse(e.data)); };
      este.onclose = function () {
        if (este !== ws) return;
        alCaer();
        reloj = setTimeout(abrir, espera);
        espera = Math.min(espera * 1.6, 5000);
      };
    }
    c.enviar = function (m) { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; };
    c.reiniciar = function () { var v = ws; ws = null; if (v) { v.onclose = null; v.close(); } abrir(); };
    c.cerrar = function () { clearTimeout(reloj); var v = ws; ws = null; if (v) { v.onclose = null; v.close(); } };
    setInterval(function () { c.enviar({ t: 'hola' }); }, 15000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && ws && ws.readyState > 1) { espera = 500; abrir(); }
    });
    abrir();
    return c;
  }

  // Efectos de sonido generados, sin archivos
  var ctx = null;
  function despertar() {
    try {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!ctx && A) ctx = new A();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    } catch (e) { /* sin efectos */ }
  }
  function nota(f, cuando, dura, tipo, vol) {
    if (!ctx || ctx.state !== 'running') return;
    var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + cuando;
    o.type = tipo; o.frequency.value = f;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dura);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dura);
  }
  var son = {
    pulsa: function () { nota(180, 0, 0.35, 'square', 0.25); nota(120, 0, 0.4, 'sawtooth', 0.2); },
    bien: function () { nota(523, 0, 0.2, 'triangle', 0.4); nota(659, 0.12, 0.2, 'triangle', 0.4); nota(784, 0.24, 0.45, 'triangle', 0.4); },
    mal: function () { nota(220, 0, 0.25, 'square', 0.15); nota(165, 0.2, 0.5, 'square', 0.15); },
    rebote: function () { nota(300, 0, 0.12, 'triangle', 0.4); nota(450, 0.13, 0.12, 'triangle', 0.4); nota(675, 0.26, 0.25, 'triangle', 0.4); }
  };

  function chip(grupo, valor, texto, activo) {
    return '<button class="chip' + (activo ? ' si' : '') + '" data-a="ajuste" data-g="' + grupo + '" data-v="' + valor + '" data-foco="' + grupo + valor + '" aria-pressed="' + !!activo + '">' + texto + '</button>';
  }
  function ajustes(st) {
    var a = st.ajustes, h = '', i, d;
    h += '<div class="fila"><span class="et">Rondas</span><span class="chips">';
    for (i = 10; i <= 20; i += 5) h += chip('rondas', i, i, a.rondas === i);
    h += '</span></div><div class="fila"><span class="et">Décadas</span><span class="chips">';
    for (d = 1970; d <= 2020; d += 10) h += chip('decada', d, d < 2000 ? (d - 1900) + 's' : d + 's', a.decadas.indexOf(d) >= 0);
    h += '</span></div><div class="fila"><span class="et">Idioma</span><span class="chips">' +
      chip('idioma', 'todos', 'Todo', a.idioma === 'todos') + chip('idioma', 'es', 'Español', a.idioma === 'es') + chip('idioma', 'int', 'Internacional', a.idioma === 'int');
    h += '</span></div><div class="fila"><span class="et">Respuesta</span><span class="chips">' +
      chip('modo', 'escribir', 'En el móvil', a.modo === 'escribir') + chip('modo', 'voz', 'En voz alta', a.modo === 'voz') + '</span></div>';
    return h;
  }
  function mandarAjuste(con, b) {
    var g = b.getAttribute('data-g'), v = b.getAttribute('data-v'), m = { t: 'ajustes' };
    m[g] = g === 'rondas' || g === 'decada' ? +v : v;
    con.enviar(m);
  }
  function faltaPara(st) {
    if (!st.hayPantalla) return 'Abre el juego en la tele para poder empezar';
    var n = 0;
    st.jugadores.forEach(function (j) { if (j.conectado) n++; });
    if (!n) return 'Falta que entre alguien con el móvil';
    return '';
  }
  function detalle(r) {
    if (r.okT && r.okA) return 'título y artista';
    if (r.okT) return 'título';
    if (r.okA) return 'solo el artista';
    return r.textoT || r.textoA ? 'ha fallado' : 'sin respuesta';
  }
  function ganador(p) { return p.azul === p.rojo ? null : p.azul > p.rojo ? 'azul' : 'rojo'; }

  return { EQ: EQ, esc: esc, leer: leer, guardar: guardar, conectar: conectar, despertar: despertar, son: son, ajustes: ajustes, mandarAjuste: mandarAjuste, faltaPara: faltaPara, detalle: detalle, ganador: ganador };
})();
