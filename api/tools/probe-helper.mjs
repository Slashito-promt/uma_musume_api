import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..', '..');

// 1) ¿Existe el HTML y qué tamaño tiene?
try {
  const s = await stat(path.join(ROOT, 'api', 'public', 'site', 'manga', 'index.html'));
  console.log('existe:', s.size, 'bytes');
} catch (e) {
  console.log('NO existe:', e.message);
}

// 2) Simula la lógica del fallback de helpers.ts
const url = '/manga/';
const pathname = new URL(url, 'http://localhost').pathname;
const cleanPath = pathname.replace(/\/+$/, '') || '/';
console.log({ pathname, cleanPath, coincide: cleanPath === '/manga' });
