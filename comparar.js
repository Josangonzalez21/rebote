'use strict';
// Comparación tolerante: ignora tildes, mayúsculas, signos y pequeñas faltas.
function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`´.]/g, '').replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(and|y)\b/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^(the|el|la|los|las) (?=.)/, '');
}
const sinParentesis = (s) => String(s || '').replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/ - .*$/, ' ').trim() || String(s || '');

function distancia(a, b) {
  let ant = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const act = [i];
    for (let j = 1; j <= b.length; j++) {
      act[j] = Math.min(ant[j] + 1, act[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    ant = act;
  }
  return ant[b.length];
}
function parecido(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.replace(/\D/g, '') !== b.replace(/\D/g, '')) return false;   // «Vol. 52» no es «Vol. 53»
  const x = a.replace(/ /g, ''), y = b.replace(/ /g, '');
  if (x === y) return true;
  const permitidas = y.length <= 3 ? 0 : y.length <= 7 ? 1 : Math.floor(y.length * 0.22);
  return Math.abs(x.length - y.length) <= permitidas && distancia(x, y) <= permitidas;
}
function coincide(respuesta, validas) {
  const r = norm(respuesta);
  if (!r) return false;
  return validas.map(norm).some((v) => {
    if (!v) return false;
    if (parecido(r, v)) return true;
    const tr = r.split(' '), tv = v.split(' ');
    // Ha escrito el título y algo más ("billie jean de michael jackson")
    if (v.length >= 5 && tr.length <= tv.length + 4 && (' ' + r + ' ').includes(' ' + v + ' ')) return true;
    // Títulos largos: basta con la mayoría de las palabras
    if (tv.length >= 4 && tr.length <= tv.length + 2) {
      const n = tv.filter((p) => tr.some((q) => parecido(q, p))).length;
      return n / tv.length >= 0.7;
    }
    return false;
  });
}
const variantesTitulo = (c) => [c.titulo, sinParentesis(c.titulo), ...c.altTitulos];
function variantesArtista(c) {
  const v = [...c.artistas, ...c.altArtistas];
  const generico = /^(people|silencio|visible|isla|social|futura|house|houses|animals|dragons|girls|boys|carlos|manuel|palo|straits|purple|park|minds|patrol|stripes|zona|armado|loco|fuego)$/;
  c.artistas.forEach((a) => {           // vale el apellido: "Jackson", "Iglesias"…
    const p = norm(a).split(' ');
    const u = p[p.length - 1];
    if (p.length === 2 && u.length >= 5 && !generico.test(u)) v.push(u);
  });
  return v;
}
module.exports = {
  norm, sinParentesis, parecido,
  aciertaTitulo: (r, c) => coincide(r, variantesTitulo(c)),
  aciertaArtista: (r, c) => coincide(r, variantesArtista(c)),
};
