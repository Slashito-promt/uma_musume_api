#!/usr/bin/env node
/**
 * web:publish — Publica la salida del build de Astro donde la API pueda servirla.
 *
 * Paso explícito (nunca una coincidencia de rutas): copia `web/dist` → `api/public/site`.
 * El servidor lee esa carpeta al arrancar, así que hay que reiniciarlo tras publicar.
 *
 * Uso:
 *   node api/tools/publish-web.mjs
 */
import { cp, rm, mkdir, readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const ORIGEN = path.join(ROOT, 'web', 'dist');
const DESTINO = path.join(ROOT, 'api', 'public', 'site');

const existe = async (p) => {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
};

if (!(await existe(path.join(ORIGEN, 'index.html')))) {
  console.error('✗ No existe web/dist/index.html. Ejecuta antes: npm run web:build');
  process.exit(1);
}

await rm(DESTINO, { recursive: true, force: true });
await mkdir(DESTINO, { recursive: true });
await cp(ORIGEN, DESTINO, { recursive: true });

const listar = async (dir, base = '') => {
  const salida = [];
  for (const entrada of await readdir(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${entrada.name}` : entrada.name;
    if (entrada.isDirectory()) salida.push(...(await listar(path.join(dir, entrada.name), rel)));
    else {
      const info = await stat(path.join(dir, entrada.name));
      salida.push({ rel, bytes: info.size });
    }
  }
  return salida;
};

const archivos = await listar(DESTINO);
console.log(`✓ Publicado en api/public/site (${archivos.length} archivo(s)):`);
for (const a of archivos) console.log(`   ${a.rel.padEnd(34)} ${String(a.bytes).padStart(9)} B`);
console.log('\nReinicia la API para que sirva la nueva página: npm start');
