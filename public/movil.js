/* Móvil de cada jugador: entrada, pulsador, respuesta y mandos de quien dirige la sala. */
(function () {
  'use strict';
  var esc = R.esc, $ = function (id) { return document.getElementById(id); };
  var vista = $('vista'), st = null, con = null, finLocal = 0, ultimo = '', avisado = '';
  var sesion = R.leer('jugador'), pedido = null, error = '', luz = null;
  var form = { codigo: '', nombre: R.leer('nombre') || '', equipo: '' };
  var deUrl = /[?&]sala=(\d{4})/.exec(location.search);
  if (deUrl) { form.codigo = deUrl[1]; if (sesion && sesion.codigo !== deUrl[1]) sesion = null; }

  function abrir() {
    if (con) con.cerrar();
    con = R.conectar(function () {
      $('red').hidden = true;
      if (sesion) con.enviar({ t: 'entrar', codigo: sesion.codigo, token: sesion.token, solo: true });
      else if (pedido) con.enviar(pedido);
    }, recibir, function () { $('red').hidden = !st; });
  }
  function recibir(m) {
    if (m.t === 'dentro') { sesion = { codigo: m.codigo, token: m.token }; R.guardar('jugador', sesion); error = ''; pedido = null; pantallaEncendida(); }
    else if (m.t === 'sustituido') { con.cerrar(); st = null; poner('<div class="aviso"><h1>Rebote</h1><p>Has abierto el juego en otra pestaña de este móvil. Sigue allí.</p></div>', ''); }
    else if (m.t === 'error') {
      if (m.que === 'noexiste' || m.que === 'fuera') { if (sesion) form.codigo = deUrl ? form.codigo : ''; sesion = null; R.guardar('jugador', null); }
      error = m.texto; st = null; pedido = null; con.cerrar(); entrada();
    } else if (m.t === 'estado') {
      st = m; finLocal = m.restante ? Date.now() + m.restante : 0;
      vibrar(); pintar();
    }
  }
  function pantallaEncendida() {
    if (navigator.wakeLock && !luz) navigator.wakeLock.request('screen').then(function (l) { luz = l; l.addEventListener('release', function () { luz = null; }); }, function () {});
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && st) pantallaEncendida(); });
  function vibrar() {
    var mio = st.turno && st.turno.id === st.yo.id, k = st.ronda + st.fase + !!mio;
    if (k === avisado) return; avisado = k;
    if (navigator.vibrate && (mio || (st.fase === 'rebote' && st.yo.puede))) navigator.vibrate(mio ? 120 : [60, 50, 60]);
  }

  function poner(html, color) {
    document.body.setAttribute('data-color', color || '');
    if (html === ultimo) return;
    ultimo = html; vista.innerHTML = html; window.scrollTo(0, 0);
  }

  function entrada() {
    poner('<form id="entrar" class="entrada" novalidate><h1>Rebote</h1><p class="error" role="alert">' + esc(error) + '</p>' +
      '<label for="codigo">Código de la sala</label><input id="codigo" class="cod" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="0000" value="' + esc(form.codigo) + '">' +
      '<label for="nombre">Tu nombre</label><input id="nombre" maxlength="14" autocomplete="nickname" autocapitalize="words" value="' + esc(form.nombre) + '">' +
      '<p class="et">Elige equipo y entra</p><div class="equipos"><button type="button" class="azul" data-eq="azul">Azul</button><button type="button" class="rojo" data-eq="rojo">Rojo</button></div>' +
      '<button type="button" class="enlace" data-eq="presentador">Entrar como presentador</button><p class="ayuda">El presentador no juega: ve la respuesta y decide si es correcta cuando se responde en voz alta.</p></form>', '');
  }

  function cabecera() {
    return '<header><b class="a">' + st.puntos.azul + '</b><span>' + (st.ronda ? 'Ronda ' + st.ronda + ' de ' + st.total : 'Sala ' + st.codigo) + '</span><b class="r">' + st.puntos.rojo + '</b></header>';
  }
  function mandos(manda) {
    if (!manda) return '';
    var f = st.fase, h = '<footer>';
    if (f === 'revelacion') h += '<button data-a="siguiente">' + (st.ronda >= st.total ? 'Ver el resultado' : 'Siguiente canción') + '</button>';
    if (f === 'sonando' || f === 'rebote') h += '<button data-a="saltar">Saltar canción</button>';
    if (f !== 'final') h += '<button data-a="terminar">Terminar partida</button>';
    return h + '</footer>';
  }

  function pintar() {
    if (!st) return entrada();
    var f = st.fase, yo = st.yo, pres = yo.presentador, eq = yo.equipo, t = st.turno, h, color = pres ? '' : eq;
    var manda = !!pres;
    st.jugadores.forEach(function (j) { if (j.id === yo.id && j.lider) manda = true; });
    var hueco = '<div class="centro">', mio = t && !pres && t.id === yo.id;

    if (f === 'lobby') {
      h = cabecera() + '<div class="centro espera"><h1>' + esc(yo.nombre) + '</h1>';
      if (pres) h += '<p>Eres el presentador</p>';
      else h += '<p>Equipo ' + R.EQ[eq] + '</p><button class="enlace" data-a="cambiar">Cambiar al equipo ' + (eq === 'azul' ? 'Rojo' : 'Azul') + '</button>';
      if (manda) {
        var falta = R.faltaPara(st);
        h += '<div class="ajustes">' + R.ajustes(st) + '</div><button class="grande" data-a="empezar"' + (falta ? ' disabled' : '') + '>Empezar partida</button><p class="ayuda">' + esc(st.aviso || falta || st.disponibles + ' canciones con estos filtros') + '</p>';
      } else h += '<p class="ayuda">Esperando a que empiece la partida. Mira la tele.</p>';
      h += '<button class="enlace" data-a="salir">Salir de la sala</button></div>';
    } else if (f === 'final') {
      var g = R.ganador(st.puntos);
      h = cabecera() + hueco + '<h1>' + (!g ? 'Empate' : pres ? 'Gana ' + R.EQ[g] : g === eq ? '¡Habéis ganado!' : 'Habéis perdido') + '</h1>';
      st.jugadores.forEach(function (j) { if (j.id === yo.id) h += '<p>Has sumado ' + j.puntos + (j.puntos === 1 ? ' punto' : ' puntos') + '</p>'; });
      h += (manda ? '<button class="grande" data-a="empezar">Revancha</button><button class="enlace" data-a="lobby">Cambiar equipos o ajustes</button>' : '<p class="ayuda">¿Revancha? Se lanza desde la tele.</p>') + '</div>';
    } else if (f === 'revelacion') {
      var c = st.cancion;
      h = cabecera() + hueco + '<h2>' + esc(c.titulo) + '</h2><p>' + esc(c.artista) + '</p>';
      st.respuestas.forEach(function (r) { h += '<p class="res"><b>' + esc(r.nombre) + '</b>: ' + R.detalle(r) + ', +' + r.suma + '</p>'; });
      h += (c.enlace ? '<a href="' + esc(c.enlace) + '" target="_blank" rel="noopener">Escuchar en Apple Music</a>' : '') + '</div>' + mandos(manda);
    } else if (pres) {
      h = cabecera() + hueco;
      if (st.chuleta) h += '<p class="ayuda">Respuesta (no la enseñes)</p><h2>' + esc(st.chuleta.titulo) + '</h2><p>' + esc(st.chuleta.artista) + '</p>';
      if (f === 'respondiendo' && t.voz) {
        h += '<p class="res">Responde <b>' + esc(t.nombre) + '</b>. ¿Qué ha acertado?</p><div class="juez">' +
          (st.artistaDe ? '<button data-j="10">El título (+2)</button>' : '<button data-j="11">Título y artista (+3)</button><button data-j="10">Solo el título (+2)</button><button data-j="01">Solo el artista (+1)</button>') +
          '<button data-j="00">Nada</button></div>';
      } else h += '<p class="res">' + (f === 'sonando' ? 'Está sonando' : f === 'rebote' ? 'Rebote para el equipo ' + R.EQ[st.soloEquipo] : f === 'respondiendo' ? esc(t.nombre) + ' está escribiendo' : 'Preparando la canción') + '</p>';
      h += '</div>' + mandos(manda);
    } else if (mio && !t.voz) {
      color += ' escribe';
      h = '<form id="resp" class="entrada" autocomplete="off"><div class="tiempo"><i id="barra"></i></div><h2>¡Te toca!</h2>' +
        '<label for="ti">Canción (2 puntos)</label><input id="ti" maxlength="80" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="' + (st.artistaDe ? 'send' : 'next') + '">' +
        (st.artistaDe ? '<p class="ayuda">El artista ya está acertado.</p>' : '<label for="ar">Artista (1 punto)</label><input id="ar" maxlength="80" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send">') +
        '<button class="grande" type="submit">Responder</button><p class="ayuda">No importan las tildes ni las faltas pequeñas.</p></form>';
    } else if (mio) {
      h = cabecera() + hueco + '<h1>¡Te toca!</h1><p>Di en voz alta el título y el artista</p></div>';
    } else {
      var txt, sub = '';
      if (yo.puede) { txt = f === 'rebote' ? '¡Rebote!' : '¡Pulsa!'; sub = f === 'rebote' ? 'Pulsa y responde' : ''; }
      else if (f === 'respondiendo') { txt = esc(t.nombre); sub = t.equipo === eq ? 'Responde tu equipo' : 'Responde el otro equipo'; }
      else if (f === 'rebote') { txt = 'Espera'; sub = 'Rebote para el otro equipo'; }
      else { txt = 'Atento'; sub = 'La canción está a punto de sonar'; }
      h = cabecera() + '<div class="centro"><button id="pulsador" class="' + (txt.length > 9 ? 'largo' : '') + '"' + (yo.puede ? '' : ' disabled') + '><strong>' + txt + '</strong>' + (sub ? '<span>' + sub + '</span>' : '') + '</button></div>' + mandos(manda);
    }
    poner(h, color);
    reloj();
    if (mio && !t.voz && document.activeElement === document.body) { var i = $('ti'); if (i) i.focus(); }
  }
  function reloj() {
    var b = $('barra');
    if (b && st && st.dura) b.style.width = (100 * Math.max(0, finLocal - Date.now()) / st.dura) + '%';
  }
  setInterval(reloj, 200);

  // El pulsador reacciona al tocar, no al soltar: cada milésima cuenta
  function golpe(e) {
    var b = e.target;
    while (b && b !== document && b.id !== 'pulsador') b = b.parentNode;
    if (!b || b === document || b.disabled || !st) return;
    con.enviar({ t: 'pulsar', ronda: st.ronda });
    if (navigator.vibrate) navigator.vibrate(40);
  }
  document.addEventListener(window.PointerEvent ? 'pointerdown' : 'touchstart', golpe);
  document.addEventListener('keydown', function (e) { if ((e.keyCode === 32 || e.keyCode === 13) && e.target.id === 'pulsador') golpe(e); });

  document.addEventListener('submit', function (e) {
    e.preventDefault();
    if (e.target.id === 'resp') {
      var ti = $('ti'), ar = $('ar');
      if (ar && document.activeElement === ti && !ar.value) { ar.focus(); return; }   // «Siguiente» en el teclado
      con.enviar({ t: 'responder', titulo: ti.value, artista: ar ? ar.value : '' });
      if (document.activeElement) document.activeElement.blur();
    }
  });
  function entrar(eq) {
    form.codigo = $('codigo').value.replace(/\D/g, ''); form.nombre = $('nombre').value.trim(); form.equipo = eq;
    error = form.codigo.length !== 4 ? 'Pon el código de 4 cifras que sale en la tele.' : !form.nombre ? 'Escribe tu nombre.' : '';
    if (error) { entrada(); return; }
    R.guardar('nombre', form.nombre);
    sesion = null;
    pedido = { t: 'entrar', codigo: form.codigo, nombre: form.nombre, equipo: eq };
    abrir();
  }
  document.addEventListener('click', function (e) {
    var b = e.target;
    while (b && b !== document && b.tagName !== 'BUTTON') b = b.parentNode;
    if (!b || b === document || b.disabled) return;
    var a = b.getAttribute('data-a'), eq = b.getAttribute('data-eq'), j = b.getAttribute('data-j');
    if (eq) { e.preventDefault(); entrar(eq); }
    else if (j) con.enviar({ t: 'juez', titulo: j.charAt(0) === '1', artista: j.charAt(1) === '1' });
    else if (a === 'ajuste') R.mandarAjuste(con, b);
    else if (a === 'cambiar') con.enviar({ t: 'equipo', equipo: st.yo.equipo === 'azul' ? 'rojo' : 'azul' });
    else if (a === 'salir') { con.cerrar(); sesion = null; st = null; R.guardar('jugador', null); entrada(); }
    else if (a === 'terminar') { if (window.confirm('¿Terminar la partida y volver a la sala?')) con.enviar({ t: 'lobby' }); }
    else if (a) con.enviar({ t: a });
  });

  entrada();
  if (sesion) abrir();
})();
