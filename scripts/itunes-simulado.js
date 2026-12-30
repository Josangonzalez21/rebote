'use strict';
// iTunes de mentira para probar sin conexión: devuelve la canción pedida y un tono de 30 s.
const http = require('http');
const canciones = require('../canciones');
const { sinParentesis } = require('../comparar');
const n = 8000 * 30, wav = Buffer.alloc(44 + n);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + n, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(n, 40);
for (let i = 0; i < n; i++) wav[44 + i] = 128 + 30 * Math.sin(i / 6);
module.exports = (puerto) => new Promise((ok) => {
  const s = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x');
    r.setHeader('Access-Control-Allow-Origin', '*');
    if (u.pathname === '/a.wav') {
      const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
      const a = m ? +m[1] : 0, b = m && m[2] ? +m[2] : wav.length - 1;
      r.writeHead(m ? 206 : 200, { 'Content-Type': 'audio/wav', 'Accept-Ranges': 'bytes', 'Content-Length': b - a + 1, ...(m && { 'Content-Range': `bytes ${a}-${b}/${wav.length}` }) });
      return r.end(wav.subarray(a, b + 1));
    }
    if (u.pathname === '/arte.svg') { r.setHeader('Content-Type', 'image/svg+xml'); return r.end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#0b1030"/><circle cx="5" cy="5" r="3" fill="#ffd60a"/></svg>'); }
    const base = `http://localhost:${puerto}`, term = u.searchParams.get('term');
    const c = canciones.find((x) => sinParentesis(x.titulo) + ' ' + x.artistas[0] === term);
    const cancion = (t, a) => ({ trackName: t, artistName: a, collectionName: 'Disco', previewUrl: base + '/a.wav', artworkUrl100: base + '/arte.svg', trackViewUrl: base + '/arte.svg' });
    r.setHeader('Content-Type', 'application/json');
    return r.end(JSON.stringify({ results: c ? [cancion(c.titulo + ' (Karaoke Version)', c.artista), cancion(c.titulo + ' (Remastered)', c.artista)] : [] }));
  }).listen(puerto, () => ok(s));
});
if (require.main === module) module.exports(+process.argv[2] || 4999);
