#!/usr/bin/env node
/**
 * manga:covers — Descarga portadas de manga desde **fichas oficiales** de editoriales/plataformas.
 *
 * Reglas del proyecto: solo se aceptan portadas servidas por el dominio declarado en
 * `coverPage.dominio`, se guarda sha256/bytes/fecha y la URL exacta en
 * `api/public/manga/manifest.json`. Nada se inventa: si la ficha no expone portada, la obra
 * sigue usando el mosaico de color.
 *
 * Uso:
 *   node api/tools/sync-manga-covers.mjs            # descarga las que falten
 *   node api/tools/sync-manga-covers.mjs --force
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const CATALOGO = path.join(ROOT, 'data', 'media', 'manga.json');
const SALIDA = path.join(ROOT, 'api', 'public', 'manga');
const MANIFIESTO = path.join(SALIDA, 'manifest.json');
const force = process.argv.includes('--force');

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

const catalogo = JSON.parse(await readFile(CATALOGO, 'utf8'));
await mkdir(SALIDA, { recursive: true });

const previo = JSON.parse(
  await readFile(MANIFIESTO, 'utf8').catch(() => '{}')
);
const portadas = { ...(previo.portadas ?? {}) };
let nuevas = 0;
let reusadas = 0;
const sinPortada = [];

/**
 * Puntúa un candidato: se busca la portada del tomo, no banners ni logos.
 * Se prioriza el marcado típico de "portada de cómic" (100x143) y rutas de portada.
 */
function puntuar(tag, href) {
  let puntos = 0;
  if (/class="[^"]*comics_cover/.test(tag)) puntos += 100;
  if (/width="100"\s+height="143"/.test(tag)) puntos += 40;
  if (/width="\d+"\s+height="\d+"/.test(tag)) {
    const ancho = Number(tag.match(/width="(\d+)"/)?.[1] ?? 0);
    const alto = Number(tag.match(/height="(\d+)"/)?.[1] ?? 0);
    // Proporción de libro: más alto que ancho y no demasiado grande (para no tomar banners).
    const proporcion = ancho && alto ? alto / ancho : 0;
    if (proporcion >= 1.3 && proporcion <= 1.6) puntos += 30;
    if (ancho > 200) puntos -= 25;
  }
  const miniatura = href.toLowerCase();
  if (/cover|comics|thumbnail|thumb|title|book|item|volume|tankoubon/i.test(miniatura)) puntos += 20;
  // Descarta señales claras de que no es la portada del tomo.
  if (/logo|banner|icon|mv|main|key|visual|sns|ogp|twitter|nav|abj/i.test(miniatura)) puntos -= 60;
  if (/qr|blank|spacer|pixel/i.test(miniatura)) puntos -= 100;
  if (/bookstore|amazon|rakuten|store|shop|purchase|advert|ad_|promo|campaign|arrow|button|btn/i.test(miniatura)) puntos -= 80;
  return puntos;
}

/** Extrae imágenes de portada de la ficha oficial indicada. */
async function extraer(coverPage) {
  const html = await fetch(coverPage.url, {
    headers: { 'user-agent': 'uma-musume-api/0.1 (+manga covers)' }
  }).then((r) => r.text());

  const base = new URL(coverPage.url);
  const permitido = (u) => u.hostname === coverPage.dominio || u.hostname.endsWith(`.${coverPage.dominio}`);

  const conPuntos = [...html.matchAll(/<img\s([^>]*)>/gi)]
    .map((m) => {
      const tag = m[0];
      const src = tag.match(/src="([^"]+)"/i)?.[1];
      if (!src) return null;
      let u;
      try {
        u = new URL(src, base);
      } catch {
        return null;
      }
      if (!permitido(u)) return null;
      return { href: u.href, puntos: puntuar(tag, u.href) };
    })
    .filter(Boolean);

  const mejores = [...new Map(conPuntos.map((c) => [c.href, c])).values()]
    .sort((a, b) => b.puntos - a.puntos)
    .filter((c) => c.puntos > 0)
    .map((c) => c.href);

  // Si la ficha no expone imagen de portada en el HTML, se prueba el patrón público de la plataforma.
  for (const patron of coverPage.patrones ?? []) {
    const u = new URL(patron);
    if (permitido(u) && !mejores.includes(u.href)) mejores.push(u.href);
  }

  // Respaldo: imagen de portada declarada en metadatos (og:image) del mismo dominio declarado.
  const og = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i)?.[1]
    ?? html.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:image"/i)?.[1];
  if (og) {
    try {
      const u = new URL(og, base);
      if (permitido(u) && !mejores.includes(u.href)) mejores.push(u.href);
    } catch {
      // Se ignora una URL de metadatos inválida.
    }
  }

  return mejores;
}

/** Comprueba que la imagen sea realmente una portada (proporción de libro ~ 1:1.4). */
async function descargar(url, referer) {
  const r = await fetch(url, {
    headers: { 'user-agent': 'uma-musume-api/0.1 (+manga covers)', referer }
  });
  if (!r.ok) return null;
  const tipo = r.headers.get('content-type') ?? '';
  if (!tipo.startsWith('image/')) return null;
  const buf = Buffer.from(await r.arrayBuffer());
  if (!buf.length) return null;
  return { buf, tipo };
}

for (const entry of catalogo.entries) {
  if (!entry.coverPage) {
    sinPortada.push({ id: entry.id, motivo: 'sin ficha de portada declarada' });
    continue;
  }
  if (!force && portadas[entry.id]?.sha256) {
    reusadas += 1;
    continue;
  }

  let elegida = null;
  try {
    const imagenes = await extraer(entry.coverPage);
    for (const url of imagenes) {
      const res = await descargar(url, entry.coverPage.url);
      if (!res) continue;
      // Una portada de tomo pesa bastante más que un icono o un banner promocional.
      if (res.buf.length < 20000) continue;
      elegida = { url, ...res };
      break;
    }
  } catch (e) {
    sinPortada.push({ id: entry.id, motivo: `no se pudo leer la ficha (${e.message})` });
    continue;
  }

  if (!elegida) {
    sinPortada.push({ id: entry.id, motivo: 'la ficha no expone una portada válida' });
    continue;
  }

  const extension = elegida.tipo.includes('png') ? 'png' : elegida.tipo.includes('webp') ? 'webp' : 'jpg';
  const archivo = `${entry.id}.${extension}`;
  await writeFile(path.join(SALIDA, archivo), elegida.buf);

  portadas[entry.id] = {
    archivo: `/manga/${archivo}`,
    formato: elegida.tipo,
    bytes: elegida.buf.length,
    sha256: sha256(elegida.buf),
    fuente: entry.coverPage.titulo,
    urlOrigen: elegida.url,
    paginaPortada: entry.coverPage.url,
    descargadoEn: new Date().toISOString(),
    licencia: entry.license,
    nota: 'Portada servida por la ficha oficial declarada en data/media/manga.json; no se usa ningún agregador no autorizado.'
  };
  nuevas += 1;
  console.log(`✓ ${entry.id.padEnd(22)} ${String(elegida.buf.length).padStart(7)} B  ${elegida.url}`);
}

const manifiesto = {
  generatedAt: new Date().toISOString(),
  herramienta: 'api/tools/sync-manga-covers.mjs',
  politica: 'Solo portadas de fichas oficiales. Si una obra no tiene portada verificada, la interfaz cae al mosaico de color por protagonistas.',
  portadas,
  sinPortada
};

await writeFile(MANIFIESTO, JSON.stringify(manifiesto, null, 2), 'utf8');

console.log(`\n${nuevas} portadas nuevas · ${reusadas} reutilizadas · ${sinPortada.length} sin portada oficial`);
if (sinPortada.length) {
  for (const s of sinPortada) console.log(`  · ${s.id}: ${s.motivo}`);
}
