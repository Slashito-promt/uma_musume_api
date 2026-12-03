#!/usr/bin/env node
/**
 * art:sync-jp — Ilustraciones de los personajes que sólo están en JP.
 *
 * Fuente: umamusumedb.com (proyecto MIT de shiyuzi-ship-it), que sirve el arte del juego
 * por id de carta: /img/characters/<cardId>.webp
 *
 * AVISO DE PROCEDENCIA: el portal oficial (umamusume.jp) no es alcanzable desde este entorno
 * (interceptación TLS: certificado no confiable) y el CMS oficial exige API key, así que estas
 * imágenes llegan de un espejo comunitario del arte, NO descargadas del dominio de Cygames.
 * Cada descarga queda registrada con URL exacta, bytes y sha256 en
 * api/public/umas/manifest-jp.json. El arte pertenece a Cygames, Inc.
 *
 * Uso:
 *   node api/tools/sync-art-jp.mjs            # descarga las que falten
 *   node api/tools/sync-art-jp.mjs --force    # fuerza re-descarga
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DIST = path.join(ROOT, 'data', 'dist');
const SALIDA = path.join(ROOT, 'api', 'public', 'umas');
const MANIFIESTO = path.join(SALIDA, 'manifest-jp.json');
const ORIGEN = 'https://umamusumedb.com/img/characters';
const args = new Set(process.argv.slice(2));
const force = args.has('--force');

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

const personajes = JSON.parse(await readFile(path.join(DIST, 'jpCharacters.json'), 'utf8')).data;
const previo = await readFile(MANIFIESTO, 'utf8')
  .then(JSON.parse)
  .catch(() => ({ imagenes: {} }));

await mkdir(SALIDA, { recursive: true });
const imagenes = { ...(previo.imagenes ?? {}) };
const sinImagen = [];
let nuevas = 0;
let reusadas = 0;

for (const p of personajes) {
  if (!force && imagenes[p.id]?.sha256) {
    reusadas += 1;
    continue;
  }

  const cartas = (p.variants ?? []).map((v) => v.cardId).filter(Boolean);
  if (!cartas.length) {
    sinImagen.push({ id: p.id, motivo: 'sin id de carta' });
    continue;
  }

  // Se prueba con cada variante hasta que una responda con una imagen.
  let buffer = null;
  let urlUsada = null;
  for (const cardId of cartas) {
    const url = `${ORIGEN}/${cardId}.webp`;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 20000);
      const r = await fetch(url, {
        headers: { 'user-agent': 'uma-musume-api/0.1 (+art sync)' },
        signal: ctrl.signal
      });
      clearTimeout(timer);
      if (!r.ok) continue;
      const tipo = r.headers.get('content-type') ?? '';
      if (!tipo.startsWith('image/')) continue;
      const bytes = Buffer.from(await r.arrayBuffer());
      if (!bytes.length) continue;
      buffer = bytes;
      urlUsada = url;
      break;
    } catch {
      continue;
    }
  }

  if (!buffer) {
    sinImagen.push({ id: p.id, motivo: 'ninguna variante respondió' });
    continue;
  }

  const nombre = `${p.id}.webp`;
  await writeFile(path.join(SALIDA, nombre), buffer);
  imagenes[p.id] = {
    archivo: `/umas/${nombre}`,
    formato: 'image/webp',
    personaje: p.name,
    nombreJa: p.nameJa ?? null,
    cartaId: urlUsada.split('/').pop().replace('.webp', ''),
    fuente: 'umamusumedb.com (espejo comunitario, MIT)',
    urlOrigen: urlUsada,
    bytes: buffer.byteLength,
    sha256: sha256(buffer),
    descargadoEn: new Date().toISOString(),
    nota: 'Arte del juego servido por un espejo comunitario: el portal oficial no es alcanzable desde este entorno. El arte pertenece a Cygames, Inc.'
  };
  nuevas += 1;
  console.log(`✓ ${p.id.padEnd(28)} ${String(buffer.byteLength).padStart(8)} B  ${urlUsada}`);
}

const manifiesto = {
  generatedAt: new Date().toISOString(),
  herramienta: 'api/tools/sync-art-jp.mjs',
  fuente: 'https://umamusumedb.com (MIT) — espejo comunitario del arte del juego',
  descargo: 'Ilustraciones de Uma Musume: Pretty Derby © Cygames, Inc. No descargadas del portal oficial por no ser alcanzable desde este entorno; se usan sólo con fines informativos junto a una API no oficial.',
  imagenes,
  sinImagen
};

await writeFile(MANIFIESTO, JSON.stringify(manifiesto, null, 2), 'utf8');
console.log(`\n${nuevas} nuevas · ${reusadas} ya existían · ${sinImagen.length} sin imagen`);
if (sinImagen.length) console.log('Sin imagen:', JSON.stringify(sinImagen).slice(0, 400));
