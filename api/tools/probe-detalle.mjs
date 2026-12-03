// ¿Hay imagen de cuerpo completo alcanzable? ¿Y datos de "roomie" en las fuentes?
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

// 1) Patrones candidatos de imagen de cuerpo completo en el espejo comunitario.
const CARTA = '100101';
const patrones = [
  `https://umamusumedb.com/img/characters/${CARTA}.webp`,
  `https://umamusumedb.com/img/characters/${CARTA}_full.webp`,
  `https://umamusumedb.com/img/characters/${CARTA}_body.webp`,
  `https://umamusumedb.com/img/characters/${CARTA}_01.webp`,
  `https://umamusumedb.com/img/characters/${CARTA}_standing.webp`
];
console.log('— Imágenes:');
for (const u of patrones) {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 10000);
    const r = await fetch(u, { headers: { 'user-agent': 'uma-musume-api/0.1' }, signal: ctrl.signal });
    clearTimeout(t);
    console.log(`   ${r.status} ${u.split('/').pop()} (${r.headers.get('content-type')})`);
  } catch (e) {
    console.log(`   FALLO ${u.split('/').pop()} (${e.message})`);
  }
}

// 2) ¿Existe información de "roomie" en el volcado del juego?
console.log('\n— ¿Roomie en data/raw/steve1316?');
const dir = path.join(ROOT, 'data', 'raw', 'steve1316');
for (const f of await readdir(dir)) {
  if (!f.endsWith('.json')) continue;
  const txt = await readFile(path.join(dir, f), 'utf8');
  const coincide = /room/i.test(txt);
  if (coincide) {
    const muestra = (txt.match(/"[a-z_]*room[a-z_]*"\s*:/i) ?? ['?'])[0];
    console.log(`   ${f}: SÍ (${muestra})`);
  } else {
    console.log(`   ${f}: no`);
  }
}
