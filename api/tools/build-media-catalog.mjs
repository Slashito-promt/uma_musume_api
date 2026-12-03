#!/usr/bin/env node
/**
 * Construye el catálogo audiovisual desde wikitexto Wikipedia anclado por revid.
 * Las páginas HTML no se scrapean: la entrada raw ya contiene wikitexto y su revisión.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const RAW = path.join(ROOT, 'data', 'raw', 'wikipedia-media');
const OUTPUT_DIR = path.join(ROOT, 'data', 'media');
const OUTPUT = path.join(OUTPUT_DIR, 'anime.json');
const CHARACTERS = path.join(ROOT, 'data', 'dist', 'characters.json');

const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));
const normalized = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

function findTemplateEnd(text, start) {
  let depth = 0;
  for (let i = start; i < text.length - 1; i += 1) {
    const pair = text.slice(i, i + 2);
    if (pair === '{{') {
      depth += 1;
      i += 1;
    } else if (pair === '}}') {
      depth -= 1;
      i += 1;
      if (depth === 0) return i + 1;
    }
  }
  return -1;
}

function parseParams(template) {
  const params = {};
  let current = null;
  for (const line of template.split(/\r?\n/)) {
    const match = line.match(/^\|\s*([^=]+?)\s*=\s*(.*)$/);
    if (match) {
      current = match[1].trim().toLowerCase();
      params[current] = match[2].trim();
    } else if (current && line.trim()) {
      params[current] += ` ${line.trim()}`;
    }
  }
  return params;
}

function cleanWikitext(value) {
  return String(value ?? '')
    .replace(/<ref[^>]*\/>/g, '')
    .replace(/<ref[\s\S]*?<\/ref>/g, '')
    .replace(/\[\[([^\]|#]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]#]+)\]\]/g, '$1')
    .replace(/'''''?/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const [rawEpisodes, rawManifest, characterEnvelope] = await Promise.all([
  readJson(path.join(RAW, 'episodes.json')),
  readJson(path.join(RAW, 'manifest.json')),
  readJson(CHARACTERS)
]);

const characterByName = new Map();
const characterById = new Map();
for (const character of characterEnvelope.data ?? []) {
  characterByName.set(normalized(character.name), character.id);
  characterById.set(character.id, character);
  if (character.nameJa) characterByName.set(normalized(character.nameJa), character.id);
}

const rawCharacterList = await readJson(path.join(RAW, 'characters.json'));
const profileRows = rawCharacterList.wikitext.split(/\n\|-/);
const characterProfiles = [];
for (const row of profileRows) {
  const fields = row
    .split(/\r?\n/)
    .filter((line) => /^\|\s?/.test(line) && !/^\|-/.test(line))
    .map((line) => line.replace(/^\|\s?/, '').trim());
  if (fields.length < 4) continue;

  const name = fields[0].match(/\[\[([^\]|#]+)/)?.[1];
  if (!name) continue;
  const characterId = characterByName.get(normalized(name));
  if (!characterId || !characterById.has(characterId)) continue;
  const japaneseName = fields[0].match(/\{\{Nihongo\|[\s\S]*?\|([^|{}]+)\|/)?.[1] ?? null;

  characterProfiles.push({
    characterId,
    name,
    nameJa: japaneseName,
    appearances: cleanWikitext(fields[2]),
    synopsis: cleanWikitext(fields[3]),
    sourceUrl: rawManifest.paginas.characters.oldidUrl,
    sourceTitle: rawCharacterList.title,
    sourceRevision: String(rawCharacterList.revid),
    license: 'CC BY-SA 4.0'
  });
}

const text = rawEpisodes.wikitext;
const episodeEntries = [];
let cursor = 0;
while (true) {
  const start = text.indexOf('{{Episode list', cursor);
  if (start < 0) break;
  const end = findTemplateEnd(text, start);
  if (end < 0) break;

  const template = text.slice(start, end);
  const params = parseParams(template);
  const summary = params.shortsummary ?? params.longsummary ?? '';
  const rawTitle = params.title ?? '';
  const rawNativeTitle = params.nativetitle ?? '';
  const dateMatch = (params.originalairdate ?? '').match(/\{\{Start date\|\s*(\d{4})\|\s*(\d{1,2})\|\s*(\d{1,2})/i);
  const date = dateMatch
    ? `${dateMatch[1]}-${dateMatch[2].padStart(2, '0')}-${dateMatch[3].padStart(2, '0')}`
    : null;

  const preceding = text.slice(0, start);
  const headings = [...preceding.matchAll(/^={2,4}\s*(.*?)\s*={2,4}\s*$/gm)];
  const section = headings.at(-1)?.[1] ?? 'TV';
  const characterIds = new Set();
  for (const [, target] of summary.matchAll(/\[\[([^\]|#]+)(?:\|[^\]]+)?\]\]/g)) {
    const id = characterByName.get(normalized(target));
    if (id) characterIds.add(id);
  }

  episodeEntries.push({
    id: `${rawEpisodes.id}-${params.episodenumber ?? episodeEntries.length + 1}-${params.episodenumber2 ?? ''}`
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-'),
    production: cleanWikitext(section),
    episode: cleanWikitext(params.episodenumber ?? '') || null,
    title: cleanWikitext(rawTitle),
    titleJa: cleanWikitext(rawNativeTitle) || null,
    date,
    summary: cleanWikitext(summary),
    characterIds: [...characterIds],
    sourceUrl: rawManifest.paginas.episodes.oldidUrl
  });
  cursor = end;
}

const tvSeries = await readJson(path.join(RAW, 'tvseries.json'));
const cinderella = await readJson(path.join(RAW, 'cinderella.json'));

const catalog = {
  generatedAt: new Date().toISOString(),
  source: {
    id: 'wikipedia-media',
    title: rawEpisodes.title,
    url: rawManifest.paginas.episodes.url,
    oldidUrl: rawManifest.paginas.episodes.oldidUrl,
    revision: String(rawEpisodes.revid),
    license: 'CC BY-SA 4.0',
    additionalPages: [
      {
        title: tvSeries.title,
        revision: String(tvSeries.revid),
        oldidUrl: tvSeries.oldidUrl
      },
      {
        title: cinderella.title,
        revision: String(cinderella.revid),
        oldidUrl: cinderella.oldidUrl
      }
    ]
  },
  productions: [
    { id: 'tv', name: 'Serie de televisión', kind: 'tv-series', sourceRevision: String(tvSeries.revid) },
    { id: 'ova', name: 'OVA y especiales', kind: 'ova', sourceRevision: String(rawEpisodes.revid) },
    { id: 'film', name: 'Películas', kind: 'film', sourceRevision: String(cinderella.revid) },
    { id: 'web', name: 'Anime web', kind: 'web-anime', sourceRevision: String(rawEpisodes.revid) }
  ],
  characterProfiles,
  entries: episodeEntries,
  notes: [
    'Los resúmenes y relaciones de personajes se extraen de los wikilinks del resumen de episodio.',
    'Un personaje no listado en un resumen no se interpreta como ausente de la producción.',
    'La fuente es comunitaria (Wikipedia, CC BY-SA 4.0), no un feed oficial de Cygames.'
  ]
};

await mkdir(OUTPUT_DIR, { recursive: true });
await writeFile(OUTPUT, JSON.stringify(catalog, null, 2), 'utf8');
console.log(`✓ ${OUTPUT.replace(`${ROOT}${path.sep}`, '')}`);
console.log(`  episodios indexados: ${episodeEntries.length}`);
console.log(`  episodios con personajes enlazados: ${episodeEntries.filter((entry) => entry.characterIds.length).length}`);
