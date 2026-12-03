// ¿Qué es exactamente la coincidencia "room" en el volcado del juego?
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');

for (const f of ['characters.json', 'supports.json']) {
  const t = await readFile(path.join(ROOT, 'data', 'raw', 'steve1316', f), 'utf8');
  const claves = [...new Set((t.match(/"[^"]*room[^"]*"\s*:/gi) ?? []))].slice(0, 10);
  const contexto = (t.match(/.{50}room.{50}/i) ?? [''])[0].replace(/\s+/g, ' ');
  console.log(`${f}:`);
  console.log('   claves:', claves.length ? claves.join(' | ') : '(ninguna clave; coincide dentro del texto)');
  console.log('   contexto:', contexto);
}
