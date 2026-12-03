/**
 * openapi — Escribe el spec OpenAPI 3.1 generado por Fastify en openapi.json.
 * Útil para publicarlo, versionarlo o importarlo en Postman/Insomnia.
 *
 * Uso: npm run openapi
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { buildApp } from '../src/app.js';

const OUT = path.resolve(import.meta.dirname, '..', '..', 'openapi.json');
const app = await buildApp();
await app.ready();

const spec = app.swagger();
await writeFile(OUT, JSON.stringify(spec, null, 2), 'utf8');

const paths = Object.keys((spec as { paths?: Record<string, unknown> }).paths ?? {});
console.log(`Spec escrito en ${OUT}`);
console.log(`  · ${paths.length} rutas documentadas`);
for (const p of paths) console.log(`    ${p}`);

await app.close();
