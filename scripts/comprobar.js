'use strict';
// npm run comprobar: busca en iTunes todas las canciones y guarda los enlaces en fragmentos.json.
// Va despacio (unas 20 peticiones por minuto) para respetar el límite de Apple. Se puede cortar y continuar.
const fs = require('fs');
const canciones = require('../canciones');
const { buscar, cache, FICHERO } = require('../itunes');
const guardar = () => fs.writeFileSync(FICHERO, JSON.stringify(Object.fromEntries([...cache].filter(([, v]) => v)), null, 1));
(async () => {
  const faltan = [];
  for (let i = 0; i < canciones.length; i++) {
    const c = canciones[i];
    if (cache.has(c.id)) continue;
    let r, error = '';
    for (let k = 0; k < 3; k++) {
      try { r = await buscar(c); error = ''; break; } catch (e) { error = e.message; await new Promise((x) => setTimeout(x, 30000)); }
    }
    console.log(`${i + 1}/${canciones.length} ${r ? '✓' : '✗'} ${c.titulo} · ${c.artista} ${error}`);
    if (!r) faltan.push(c.titulo + ' · ' + c.artista);
    guardar();
    await new Promise((x) => setTimeout(x, 3200));
  }
  console.log(faltan.length ? '\nSin fragmento (el juego las salta solo):\n' + faltan.join('\n') : '\nTodas tienen fragmento.');
})();
