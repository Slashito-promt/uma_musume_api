#!/usr/bin/env node
/**
 * art:sync — Descarga las ilustraciones OFICIALES de cada umamusume desde el
 * portal oficial (https://umamusume.jp/character/) y las deja listas para las cards.
 *
 * Exactitud del mapeado:
 *   · No se adivina la URL: se leen del propio portal, donde cada personaje
 *     publica su slug romaji, su nombre japonés y su nombre en inglés.
 *   · Se empareja con nuestros datos por el nombre en inglés (normalizado),
 *     no por el título del archivo.
 *   · Los personajes que no emparejan se listan al final en vez de asignarse
 *     una imagen "aproximada".
 *
 * Salida: api/public/umas/<slug>.png + api/public/umas/manifest.json (con procedencia).
 *
 * Uso:
 *   node tools/sync-art.mjs
 *   node tools/sync-art.mjs --limit 10
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const OUT = path.join(ROOT, 'api', 'public', 'umas');
const SOURCE_URL = 'https://umamusume.jp/character/';
const UA = 'uma-musume-api/0.1 (+official art sync)';

const limitArg = Number(process.argv.find((a) => a.startsWith('--limit='))?.split('=')[1] ?? 0) || 0;
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const sha256 = (b) => createHash('sha256').update(b).digest('hex');

/* ------------------------ 1. Nuestros personajes --------------------------- */

const umamusume = JSON.parse(await readFile(path.join(ROOT, 'data', 'dist', 'umamusume.json'), 'utf8')).data;

/* --------------------------- 2. Portal oficial ----------------------------- */

const res = await fetch(SOURCE_URL, { headers: { 'User-Agent': UA, 'Accept-Language': 'ja,en' } });
if (!res.ok) {
  console.error(`No se pudo leer el portal oficial: HTTP ${res.status}`);
  process.exit(1);
}
const html = await res.text();

// Ilustraciones de listado: .../nombre_list.png
const art = new Map();
for (const url of new Set([...html.matchAll(/https:\/\/images\.microcms-assets\.io\/[^"'\\ ]+_list\.png/g)].map((m) => m[0]))) {
  const file = url.split('/').pop();
  art.set(file.replace(/_list\.png$/, ''), url);
}

// Cada ficha del portal: "slug",fechas...,"nombre japonés","Nombre en inglés"
const fichas = new Map();
const patron = /"([a-z0-9_]{3,30})",(?:"\d{4}-\d{2}-\d{2}T[^"]*",){1,4}"([^"]{1,40})","([A-Za-z][^"]{1,60})"/g;
for (const m of html.matchAll(patron)) {
  const [, slug, nombreJa, nombreEn] = m;
  if (!fichas.has(slug)) fichas.set(slug, { slug, nombreJa, nombreEn });
}

console.log(`Portal oficial: ${art.size} ilustraciones · ${fichas.size} fichas de personaje`);

/* ----------------------------- 3. Emparejar -------------------------------- */

const porNombreEn = new Map();
const porSlug = new Map();
for (const f of fichas.values()) {
  if (!porNombreEn.has(norm(f.nombreEn))) porNombreEn.set(norm(f.nombreEn), f);
  if (!porSlug.has(f.slug)) porSlug.set(f.slug, f);
}

const pendientes = [];
const imagenes = {};

const objetivos = limitArg ? umamusume.slice(0, limitArg) : umamusume;
for (const uma of objetivos) {
  const candidato = norm(uma.name);
  const ficha =
    porNombreEn.get(candidato) ??
    porSlug.get(candidato) ??
    porSlug.get(`${candidato}_01`) ??
    porSlug.get(candidato.replace(/_01$/, ''));
  if (!ficha) {
    pendientes.push(uma.name);
    continue;
  }
  imagenes[uma.id] = { personaje: uma.name, slugOficial: ficha.slug, nombreJa: ficha.nombreJa, nombreEn: ficha.nombreEn };
}

console.log(`Emparejados ${Object.keys(imagenes).length}/${objetivos.length}${pendientes.length ? ` · sin imagen: ${pendientes.length}` : ''}`);

/* ---------------------------- 4. Descargar --------------------------------- */

await mkdir(OUT, { recursive: true });
const manifest = { generatedAt: new Date().toISOString(), fuente: SOURCE_URL, nota: 'Ilustraciones oficiales de Cygames; uso informativo en una API no oficial.', imagenes: {}, sinImagen: pendientes };

let ok = 0;
let fallidas = 0;
for (const [id, info] of Object.entries(imagenes)) {
  const url = art.get(info.slugOficial) ?? art.get(`${info.slugOficial}_01`);
  if (!url) {
    fallidas++;
    pendientes.push(info.personaje);
    continue;
  }
  const r = await fetch(url, { headers: { 'User-Agent': UA, Referer: SOURCE_URL } });
  if (!r.ok || !(r.headers.get('content-type') ?? '').includes('image')) {
    console.warn(`✗ ${info.personaje} — HTTP ${r.status}`);
    fallidas++;
    pendientes.push(info.personaje);
    continue;
  }
  const buf = Buffer.from(await r.arrayBuffer());
  await writeFile(path.join(OUT, `${id}.png`), buf);
  manifest.imagenes[id] = {
    archivo: `/umas/${id}.png`,
    personaje: info.personaje,
    slugOficial: info.slugOficial,
    nombreJa: info.nombreJa,
    nombreEn: info.nombreEn,
    urlOficial: url,
    bytes: buf.byteLength,
    sha256: sha256(buf)
  };
  ok++;
  console.log(`✓ ${info.personaje.padEnd(20)} ${String(Math.round(buf.byteLength / 1024)).padStart(5)} KB  ← ${info.slugOficial}`);
}

manifest.sinImagen = [...new Set(pendientes)];
await writeFile(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

console.log(`\nDescargadas ${ok} ilustraciones · ${fallidas} fallidas · ${manifest.sinImagen.length} personajes sin imagen`);
console.log(`Manifest: api/public/umas/manifest.json`);
if (manifest.sinImagen.length) console.log(`Sin imagen: ${manifest.sinImagen.join(', ')}`);
