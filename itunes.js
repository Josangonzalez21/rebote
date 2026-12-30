'use strict';
// Busca el fragmento oficial de 30 s en la API pública de iTunes. No se descarga ni se guarda audio:
// la tele lo reproduce directamente desde los servidores de Apple.
const fs = require('fs');
const path = require('path');
const { norm, sinParentesis, parecido } = require('./comparar');
const BASE = process.env.ITUNES_URL || 'https://itunes.apple.com';
const PAISES = (process.env.PAISES || 'ES,US').split(',');
const FICHERO = path.join(__dirname, 'fragmentos.json');   // lo crea `npm run comprobar`

const cache = new Map();
try {
  const g = JSON.parse(fs.readFileSync(FICHERO, 'utf8'));
  Object.keys(g).forEach((k) => cache.set(k, g[k]));
} catch (e) { /* aún no existe: se busca sobre la marcha */ }

const MALAS = /karaoke|tribut|cover|originally|made famous|in the style|instrumental|8.?bit|lullaby|workout|backing|versiones de/i;
const REGULARES = /\blive\b|en vivo|en directo|remix|\bmix\b|acoustic|ac[uú]stic|english version|sped up|slowed|demo|unplugged/i;

function urlValida(u) {
  try {
    const x = new URL(u);
    if (process.env.ITUNES_URL) return true;           // servidor simulado de las pruebas
    return x.protocol === 'https:' && /(^|\.)(apple\.com|mzstatic\.com)$/.test(x.hostname);
  } catch (e) { return false; }
}

function elegir(c, resultados) {
  let mejor = null, max = 0;
  const titulos = [c.titulo, sinParentesis(c.titulo), ...c.altTitulos].map(norm);
  const artistas = [...c.artistas, ...c.altArtistas].map(norm);
  (Array.isArray(resultados) ? resultados : []).slice(0, 30).forEach((r, i) => {
    if (!r || typeof r.previewUrl !== 'string' || !urlValida(r.previewUrl)) return;
    const todo = [r.trackName, r.artistName, r.collectionName].join(' ');
    if (MALAS.test(todo)) return;
    const t = [norm(r.trackName), norm(sinParentesis(r.trackName))];
    const a = norm(r.artistName);
    if (!titulos.some((x) => t.some((y) => parecido(y, x)))) return;
    if (!artistas.some((x) => parecido(a, x) || (' ' + a + ' ').includes(' ' + x + ' '))) return;
    let p = 100 - i;
    if (REGULARES.test(todo) && !REGULARES.test(c.titulo)) p -= 50;
    if (p > max) { max = p; mejor = r; }
  });
  if (!mejor) return null;
  const arte = String(mejor.artworkUrl100 || '').replace('100x100', '600x600');
  const enlace = String(mejor.trackViewUrl || '');
  return { url: mejor.previewUrl, arte: urlValida(arte) ? arte : '', enlace: urlValida(enlace) ? enlace : '' };
}

function direccion(c, pais) {
  const q = new URLSearchParams({
    term: sinParentesis(c.titulo) + ' ' + c.artistas[0],
    country: pais, media: 'music', entity: 'song', limit: '25',
  });
  return BASE + '/search?' + q;
}

async function pedir(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!r.ok) throw new Error('iTunes respondió ' + r.status);
  return (await r.json()).results;
}

// alternativa(url) → resultados. Se usa si Apple limita al servidor: entonces pregunta la propia tele.
async function buscar(c, alternativa) {
  if (cache.has(c.id)) return cache.get(c.id);
  let hubo = false, ultimo;
  for (const pais of PAISES) {
    const url = direccion(c, pais);
    let lista = null;
    try { lista = await pedir(url); } catch (e) {
      ultimo = e;
      if (alternativa) { try { lista = await alternativa(url); } catch (e2) { ultimo = e2; } }
    }
    if (!lista) continue;
    hubo = true;
    const f = elegir(c, lista);
    if (f) { cache.set(c.id, f); return f; }
  }
  if (!hubo) throw ultimo || new Error('sin conexión con iTunes');
  cache.set(c.id, null);
  return null;
}
module.exports = { buscar, elegir, cache, FICHERO, olvidar: (id) => cache.delete(id) };
