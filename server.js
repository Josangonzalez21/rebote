'use strict';
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { WebSocketServer } = require('ws');
const QRCode = require('qrcode');
const { Sala, salas, enviar } = require('./juego');
const itunes = require('./itunes');
const CANCIONES = require('./canciones');

const PUERTO = +process.env.PORT || 3000;
const PUB = path.join(__dirname, 'public');
const fuente = (f) => require.resolve('@fontsource/' + f);
const FICHEROS = {
  '/tv': [path.join(PUB, 'tv.html'), 'text/html; charset=utf-8'],
  '/jugar': [path.join(PUB, 'movil.html'), 'text/html; charset=utf-8'],
  '/estilos.css': [path.join(PUB, 'estilos.css'), 'text/css; charset=utf-8'],
  '/comun.js': [path.join(PUB, 'comun.js'), 'text/javascript; charset=utf-8'],
  '/tv.js': [path.join(PUB, 'tv.js'), 'text/javascript; charset=utf-8'],
  '/movil.js': [path.join(PUB, 'movil.js'), 'text/javascript; charset=utf-8'],
  '/icono.png': [path.join(__dirname, 'tizen', 'icon.png'), 'image/png'],
  '/f/titulo.woff2': [fuente('passion-one/files/passion-one-latin-700-normal.woff2'), 'font/woff2'],
  '/f/texto.woff2': [fuente('rubik/files/rubik-latin-500-normal.woff2'), 'font/woff2'],
  '/f/fuerte.woff2': [fuente('rubik/files/rubik-latin-700-normal.woff2'), 'font/woff2'],
};

function ipLocal() {
  const todas = [].concat(...Object.values(os.networkInterfaces())).filter((i) => i && i.family === 'IPv4' && !i.internal);
  const casa = todas.find((i) => /^192\.168\./.test(i.address)) || todas[0];
  return casa ? casa.address : 'localhost';
}
// Dirección que deben abrir los móviles
function direccion(req) {
  const fija = process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL;
  if (fija) return fija.replace(/\/$/, '');
  const host = req.headers.host || 'localhost:' + PUERTO;
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0];
  return proto + '://' + host.replace(/^(localhost|127\.0\.0\.1)/, ipLocal());
}

const servidor = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const responder = (codigo, tipo, cuerpo, extra) => {
    res.writeHead(codigo, Object.assign({ 'Content-Type': tipo, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache' }, extra));
    res.end(cuerpo);
  };
  try {
    if (u.pathname === '/') {
      const ua = req.headers['user-agent'] || '';
      const movil = /Android|iPhone|iPad|Mobile/i.test(ua) && !/SMART-TV|SmartTV|Tizen.*TV|GoogleTV|Android TV/i.test(ua);
      return responder(302, 'text/plain', '', { Location: (movil ? '/jugar' : '/tv') + u.search });
    }
    if (u.pathname === '/salud') return responder(200, 'application/json', '{"ok":true}', { 'Access-Control-Allow-Origin': '*' });
    if (u.pathname === '/qr.svg') {
      const sala = /^\d{4}$/.test(u.searchParams.get('sala')) ? u.searchParams.get('sala') : '';
      const svg = await QRCode.toString(direccion(req) + '/jugar?sala=' + sala, { type: 'svg', margin: 1, color: { dark: '#0b1030', light: '#ffffff' } });
      return responder(200, 'image/svg+xml', svg);
    }
    if (u.pathname === '/direccion') return responder(200, 'application/json', JSON.stringify({ url: direccion(req) }));
    if (u.pathname === '/prueba') return responder(200, 'text/html; charset=utf-8', await prueba());
    const f = FICHEROS[u.pathname];
    if (!f) return responder(404, 'text/plain; charset=utf-8', 'No encontrado');
    return responder(200, f[1], fs.readFileSync(f[0]), /woff2|png/.test(f[1]) ? { 'Cache-Control': 'public, max-age=604800' } : null);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) responder(500, 'text/plain; charset=utf-8', 'Error del servidor');
    return undefined;
  }
});

// Página de diagnóstico: ¿llega este servidor a iTunes? ¿suenan los fragmentos en este aparato?
let ultimaPrueba = { cuando: 0, html: null };
async function prueba() {
  if (ultimaPrueba.html && Date.now() - ultimaPrueba.cuando < 60000) return ultimaPrueba.html;
  const mezcla = CANCIONES.slice().sort(() => Math.random() - 0.5).slice(0, 5);
  let filas = '';
  for (const c of mezcla) {
    let r;
    try {
      const f = await itunes.buscar(c);
      r = f ? '<audio controls preload="none" src="' + f.url.replace(/"/g, '') + '"></audio>' : 'Sin fragmento: el juego la saltará';
    } catch (e) { r = 'Error: ' + String(e.message).replace(/[<&]/g, ''); }
    filas += '<p><b>' + c.titulo.replace(/&/g, '&amp;') + '</b> · ' + c.artista.replace(/&/g, '&amp;') + '<br>' + r + '</p>';
  }
  const html = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Prueba de iTunes</title><body style="font:18px sans-serif;padding:20px"><h1>Prueba de iTunes</h1><p>Si ves reproductores y suenan, todo está bien.</p>' + filas;
  ultimaPrueba = { cuando: Date.now(), html };
  return html;
}

// ---------- tiempo real ----------
const wss = new WebSocketServer({ server: servidor, path: '/ws', maxPayload: 256 * 1024 });
wss.on('connection', (ws) => {
  ws.vivo = true;
  ws.cuenta = 0;
  ws.on('pong', () => { ws.vivo = true; });
  ws.on('error', () => {});
  ws.on('message', (datos) => {
    ws.vivo = true;
    if (++ws.cuenta > 60) return;                 // tope de mensajes por segundo
    let m;
    try { m = JSON.parse(datos); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    try {
      if (m.t === 'hola') return;                 // latido
      if (!ws.sala) {
        if (m.t === 'crear') {
          if (salas.size >= 500) { enviar(ws, { t: 'error', texto: 'El servidor está lleno. Prueba más tarde.' }); return; }
          const s = new Sala(); s.ver(ws, s.token); return;
        }
        if (m.t === 'ver' || m.t === 'entrar') {
          const s = salas.get(String(m.codigo));
          if (!s) { enviar(ws, { t: 'error', que: 'noexiste', texto: 'No existe ninguna sala con ese código.' }); return; }
          if (m.t === 'ver') s.ver(ws, m.token); else s.entrar(ws, m);
        }
        return;
      }
      ws.sala.mensaje(ws, m);
    } catch (e) { console.error(e); }
  });
  ws.on('close', () => { if (ws.sala) ws.sala.salir(ws); });
});
setInterval(() => wss.clients.forEach((ws) => { ws.cuenta = 0; }), 1000).unref();
setInterval(() => wss.clients.forEach((ws) => {
  if (!ws.vivo) { ws.terminate(); return; }
  ws.vivo = false; ws.ping();
}), 20000).unref();

servidor.listen(PUERTO, '0.0.0.0', () => {
  console.log('\n  REBOTE está en marcha (' + CANCIONES.length + ' canciones)\n');
  console.log('  En la tele o el ordenador:  http://' + ipLocal() + ':' + PUERTO + '/tv');
  console.log('  En los móviles:             http://' + ipLocal() + ':' + PUERTO + '\n');
});
