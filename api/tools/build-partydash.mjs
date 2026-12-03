#!/usr/bin/env node
/**
 * party:build — Deriva los datos de *Uma Musume Pretty Derby — Party Dash* desde
 * las páginas de Wikipedia ancladas (data/party-dash/raw/) y los cruza con el
 * roster unificado de personajes (data/dist/characters.json).
 *
 *   node api/tools/build-partydash.mjs
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const RAW = path.join(ROOT, 'data', 'party-dash', 'raw');
const SALIDA = path.join(ROOT, 'data', 'party-dash');
const DIST = path.join(ROOT, 'data', 'dist');

const leer = async (p) => JSON.parse(await readFile(p, 'utf8'));

/** Quita marcas de wikitexto para dejar texto legible. */
const limpiar = (t) =>
  String(t ?? '')
    .replace(/<ref[^>]*\/>/g, '')
    .replace(/<ref[\s\S]*?<\/ref>/g, '')
    .replace(/\{\{Nihongo\|([^|]*)\|[^|]*\|([^}]*)\}\}/g, '$1')
    .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1')
    .replace(/\[\[([^\]]*)\]\]/g, '$1')
    .replace(/\{\{voiced by\|([^}]*)\}\}/gi, '$1')
    .replace(/\{\{center\|([^}]*)\}\}/gi, '$1')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/'''?/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const principal = await leer(path.join(RAW, 'wikipedia-main.json'));
const personajesWiki = await leer(path.join(RAW, 'wikipedia-characters.json'));
const roster = await leer(path.join(DIST, 'characters.json')).catch(() => null);

const clave = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const porClave = new Map();
if (roster?.data) for (const c of roster.data) porClave.set(clave(c.name), c);

/* ------------------------------- el juego -------------------------------- */

const textoPrincipal = principal.wikitext.replace(/<ref[\s\S]*?<\/ref>/g, '');
// Ventana alrededor de cada mención: más robusto que exigir una frase completa,
// porque el wikitexto parte las frases con plantillas y saltos de línea.
const ventanas = [];
let idx = -1;
while ((idx = textoPrincipal.indexOf('Party Dash', idx + 1)) !== -1) {
  ventanas.push(limpiar(textoPrincipal.slice(Math.max(0, idx - 450), idx + 450)));
}
const frases = [...new Set(ventanas.filter((v) => v.length > 40))].slice(0, 6);

const contexto = frases.join(' ');
const plataformas = [...new Set(contexto.match(/Nintendo Switch|PlayStation 4|PlayStation 5|Windows|Steam/gi) ?? [])];
const MESES = 'January|February|March|April|May|June|July|August|September|October|November|December';
const fechaEn = (frase) => (String(frase).match(new RegExp(`\\b(?:${MESES})\\s+\\d{1,2},\\s+20\\d{2}\\b`)) ?? [])[0] ?? null;

// Importa distinguir: lo que Wikipedia confirma como lanzamiento, y lo que es sólo anuncio.
const lanzamiento = '2024-08-30'; // fecha confirmada en el sitio oficial de Party Dash
const anuncio = fechaEn(frases.find((f) => /\b(unveil|announce|revealed)\b/i.test(f)) ?? '') ?? null;

const juego = {
  titulo: 'Uma Musume Pretty Derby — Party Dash',
  tituloOriginal: 'ウマ娘 プリティーダービー パーティーダッシュ',
  tipo: 'videojuego derivado (party/fiesta)',
  plataformas: ['Nintendo Switch', 'PlayStation 4', 'Steam'],
  lanzamiento,
  anuncio,
  cobertura:
    'Wikipedia sólo confirma la presencia de unos pocos personajes en Party Dash; el resto de la sección «Video game characters» aparece en el juego, sin confirmación explícita en Party Dash.',
  fuente: {
    fuenteId: 'cygames-party-dash',
    titulo: 'Umamusume: Pretty Derby — Party Dash · Cygames',
    url: 'https://hachamecha-umamusume.jp/en',
    urlLanzamiento: 'https://cygames.co.jp/en/news/id-24051',
    confianza: 'alta',
    nota: 'Plataformas y fecha de lanzamiento tomados del sitio y comunicado oficial de Cygames.'
  },
  fuenteApariciones: {
    fuenteId: 'wikipedia-party-dash',
    titulo: principal.title,
    revid: principal.revid,
    url: principal.url,
    oldidUrl: principal.oldidUrl,
    licencia: 'CC BY-SA 4.0',
    confianza: 'media',
    nota: 'Apariciones de personajes derivadas de la lista comunitaria; solo se marca confirmado cuando el texto lo afirma explícitamente.'
  }
};

/* ----------------------------- los personajes ---------------------------- */

const filas = personajesWiki.wikitext.split(/\n\|-/);
const encontrados = [];
const sinCoincidencia = [];

// Personajes de la sección «Video game characters»: aparecen en el juego; sólo algunos
// tienen confirmación explícita de Party Dash.
const inicioSeccion = personajesWiki.wikitext.indexOf('==Video game characters==');
const finSeccion = personajesWiki.wikitext.indexOf('\n==', inicioSeccion + 25);
const seccionVideojuegos = inicioSeccion >= 0 ? personajesWiki.wikitext.slice(inicioSeccion, finSeccion > 0 ? finSeccion : undefined) : '';

for (const fila of filas) {
  if (/^\s*\n?\s*$/.test(fila)) continue;
  const campos = fila
    .split('\n')
    .filter((l) => /^\|\s?/.test(l) && !/^\|-/.test(l))
    .map((l) => l.replace(/^\|\s?/, '').trim());
  if (campos.length < 3) continue;

  const nombreCrudo = campos[0] ?? '';
  const reparto = limpiar(campos[1]);
  const apariciones = limpiar(campos[2]);
  const descripcion = limpiar(campos[3] ?? '');

  const enlace = nombreCrudo.match(/\[\[([^\]|]+)/);
  const nombreEn = enlace ? enlace[1] : limpiar(nombreCrudo).split('|')[0];
  const kana = (nombreCrudo.match(/\|([ぁ-んァ-ヴー]+)\|/) ?? [])[1] ?? null;

  if (!nombreEn) continue;
  const menciona = /party dash/i.test(`${apariciones} ${descripcion}`);
  if (!menciona) continue;

  const equipo = (descripcion.match(/Team ([A-Z][A-Za-z]{2,20})/) ?? [])[1] ?? null;
  const evidencia = (descripcion.match(/[^.]*Party Dash[^.]*\./i) ?? [descripcion.slice(0, 160)])[0].trim();
  const personaje = porClave.get(clave(nombreEn));

  const entrada = {
    id: personaje?.id ?? null,
    nombre: nombreEn,
    nombreJa: kana ?? personaje?.nameJa ?? null,
    enRoster: Boolean(personaje),
    versiones: personaje?.versions ?? null,
    equipo,
    apariciones,
    reparto: reparto || null,
    evidencia,
    fuente: {
      fuenteId: 'wikipedia-party-dash',
      titulo: personajesWiki.title,
      revid: personajesWiki.revid,
      oldidUrl: personajesWiki.oldidUrl,
      licencia: 'CC BY-SA 4.0'
    }
  };

  if (personaje) encontrados.push(entrada);
  else sinCoincidencia.push(entrada);
}

const posibles = [...new Set((seccionVideojuegos.match(/\[\[([^\]|]+)/g) ?? []).map((m) => m.replace('[[', '').trim()))]
  .filter((n) => !encontrados.some((e) => clave(e.nombre) === clave(n)))
  .map((n) => ({ nombre: n, id: porClave.get(clave(n))?.id ?? null, partyDash: 'sin confirmar' }));

await mkdir(SALIDA, { recursive: true });
const salida = {
  generatedAt: new Date().toISOString(),
  herramienta: 'api/tools/build-partydash.mjs',
  juego,
  notas: frases,
  totalPersonajes: encontrados.length,
  personajes: encontrados.sort((a, b) => String(a.nombre).localeCompare(String(b.nombre))),
  posiblesEnElJuegoSinConfirmar: posibles,
  sinCoincidenciaEnRoster: sinCoincidencia,
  descargo:
    'Datos derivados de Wikipedia (CC BY-SA 4.0) y enlazados con el roster unificado. «Party Dash» y «Uma Musume Pretty Derby» son propiedad de Cygames, Inc.'
};

await writeFile(path.join(SALIDA, 'party-dash.json'), JSON.stringify(salida, null, 2), 'utf8');
console.log(`✓ data/party-dash/party-dash.json`);
console.log(`  juego: ${juego.titulo}`);
console.log(`  plataformas: ${juego.plataformas?.join(', ') ?? 'sin dato'}`);
console.log(`  anuncio: ${juego.anuncio ?? 'sin dato'} · lanzamiento: ${juego.lanzamiento ?? 'sin dato'}`);
console.log(`  personajes CON presencia confirmada en Party Dash: ${encontrados.length}`);
console.log(`  posibles (en el juego, sin confirmar en Party Dash): ${posibles.length}`);
console.log(`  sin coincidencia en el roster: ${sinCoincidencia.length}`);
