/**
 * data:verify — Comprueba que los datos servidos son exactos e íntegros:
 *   1. Integridad de descarga: el md5 de cada crudo coincide con el publicado por la fuente.
 *   2. Forma de los datos: cada registro valida contra el mismo esquema que documenta la API.
 *   3. Integridad referencial: ids únicos, uniones correctas entre archivos, campos obligatorios presentes.
 *
 * Uso: npm run data:verify   ( añade `--strict` para fallar también con advertencias )
 */
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { Value } from '@sinclair/typebox/value';
import {
  Epithet,
  Race,
  Scenario,
  Skill,
  SupportCard,
  Umamusume
} from '../src/schemas.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const strict = process.argv.includes('--strict');

const errors: string[] = [];
const warnings: string[] = [];
const fail = (m: string) => errors.push(m);
const warn = (m: string) => warnings.push(m);

const readJson = async (p: string) => JSON.parse(await readFile(path.join(ROOT, p), 'utf8'));

/* -------------------- 1. Integridad de la descarga (md5) -------------------- */

const dataVersion = await readJson('data/raw/steve1316/data_version.json');
for (const [file, expectedMd5] of Object.entries<string>(dataVersion.files ?? {})) {
  const buf = await readFile(path.join(ROOT, 'data', 'raw', 'steve1316', file));
  const actual = createHash('md5').update(buf).digest('hex');
  if (actual !== expectedMd5) {
    fail(`${file}: md5 no coincide (esperado ${expectedMd5}, obtenido ${actual})`);
  }
}
console.log(`md5 verificados contra la fuente: ${Object.keys(dataVersion.files ?? {}).length} archivos`);

/* ----------------------- 2. Forma: validación de esquema -------------------- */

const entitySpec = [
  { file: 'umamusume', schema: Umamusume },
  { file: 'supportCards', schema: SupportCard },
  { file: 'skills', schema: Skill },
  { file: 'races', schema: Race },
  { file: 'epithets', schema: Epithet },
  { file: 'scenarios', schema: Scenario }
] as const;

const loaded: Record<string, { count: number; data: any[] }> = {};
for (const { file, schema } of entitySpec) {
  const doc = await readJson(`data/dist/${file}.json`);
  loaded[file] = doc;
  let bad = 0;
  for (const record of doc.data) {
    if (!Value.Check(schema, record)) {
      bad++;
      if (bad <= 3) {
        const errs = [...(Value.Errors(schema, record) as Iterable<{ path: string; message: string }>)];
        fail(`${file} «${record.id ?? record.name}»: ${errs[0]?.path ?? '?'} ${errs[0]?.message ?? 'inválido'}`);
      }
    }
  }
  if (bad > 3) fail(`${file}: ${bad} registros no validan contra el esquema documentado (se muestran los 3 primeros).`);
  if (doc.count !== doc.data.length) fail(`${file}: count declarado (${doc.count}) != longitud real (${doc.data.length}).`);
  console.log(`esquema validado: ${file.padEnd(13)} ${doc.data.length} registros OK`);
}

/* --------------------- 3. Integridad referencial y cobertura ---------------- */

// Unicidad de ids: cada entidad tiene su propio espacio de nombres.
const seenByEntity = new Map<string, Set<string>>();
for (const [file, doc] of Object.entries(loaded)) {
  const seen = new Set<string>();
  for (const r of doc.data) {
    if (seen.has(r.id)) fail(`id duplicado «${r.id}» dentro de ${file}`);
    seen.add(r.id);
    seenByEntity.set(r.id, (seenByEntity.get(r.id) ?? new Set()).add(file));
  }
}
// Los ids coincidentes entre entidades distintas son legítimos (ej. 10071 es a la
// vez carta de apoyo y habilidad); sólo se informa para que nadie asuma lo contrario.
const shared = [...seenByEntity].filter(([, files]) => files.size > 1);
if (shared.length) warn(`${shared.length} ids coinciden en varias entidades (son espacios de nombres distintos), ej. ${shared.slice(0, 5).map(([id, f]) => `${id} → ${[...f].join('+')}`).join('; ')}`);

// Unión soporte ↔ eventos
const cardsWithoutEvents = loaded.supportCards!.data.filter((c: any) => !c.hasEvents);
if (cardsWithoutEvents.length) {
  const pct = Math.round((cardsWithoutEvents.length / loaded.supportCards!.data.length) * 100);
  const msg = `${cardsWithoutEvents.length}/${loaded.supportCards!.data.length} cartas de apoyo (${pct}%) sin eventos documentados en supports.json`;
  pct > 25 ? fail(msg) : warn(msg);
}

// Unión personaje ↔ objetivos / presets / desenlaces
for (const key of ['mandatoryRaces', 'raceOutcomes'] as const) {
  const missing = loaded.umamusume!.data.filter((u: any) => !u[key]?.length);
  if (missing.length) warn(`${missing.length} umamusume sin «${key}»: ${missing.slice(0, 5).map((u: any) => u.name).join(', ')}`);
}
const withoutPresets = loaded.umamusume!.data.filter((u: any) => !u.distanceAptitudes);
if (withoutPresets.length) warn(`${withoutPresets.length} umamusume sin aptitudes de preset`);

// Epítetos que referencian personajes inexistentes
const umaNames = new Set(loaded.umamusume!.data.map((u: any) => u.name.toLowerCase()));
const orphanEpithets = loaded.epithets!.data.filter(
  (e: any) => e.characters.length && !e.characters.some((c: string) => umaNames.has(c.toLowerCase()))
);
if (orphanEpithets.length) warn(`${orphanEpithets.length} epítetos referencian personajes fuera del dataset: ${orphanEpithets.slice(0, 5).map((e: any) => e.name).join(', ')}`);

// Carreras obligatorias que no existen en el calendario
const raceNames = new Set(loaded.races!.data.map((r: any) => r.name.toLowerCase()));
const missingRaces = new Set<string>();
for (const u of loaded.umamusume!.data) {
  for (const mr of (u as any).mandatoryRaces ?? []) {
    for (const opt of mr.options ?? []) {
      if (opt.raceName && !raceNames.has(String(opt.raceName).toLowerCase())) missingRaces.add(opt.raceName);
    }
  }
}
if (missingRaces.size) warn(`${missingRaces.size} carreras de objetivos ausentes en races.json: ${[...missingRaces].slice(0, 6).join(', ')}`);

/* ---------------------- 4. Catálogo unificado y vistas web ------------------ */

const unified = await readJson('data/dist/characters.json');
const unifiedRows = unified.data ?? [];
if (unified.count !== unifiedRows.length) {
  fail(`characters.json: count declarado (${unified.count}) != longitud real (${unifiedRows.length}).`);
}
const unifiedIds = new Set<string>();
for (const character of unifiedRows) {
  if (!character.id || unifiedIds.has(character.id)) fail(`characters.json: id vacío o duplicado «${character.id}»`);
  unifiedIds.add(character.id);
  if (typeof character.servers?.jp !== 'boolean' || typeof character.servers?.global !== 'boolean') {
    fail(`characters.json «${character.id}»: falta disponibilidad booleana de servidores.`);
  }
  if (!Array.isArray(character.variants)) fail(`characters.json «${character.id}»: variants no es un array.`);
  for (const variant of character.variants ?? []) {
    if (typeof variant.servers?.jp !== 'boolean' || typeof variant.servers?.global !== 'boolean') {
      fail(`characters.json «${character.id}» variante «${variant.cardId}»: falta disponibilidad por servidor.`);
    }
  }
}
const inGlobal = unifiedRows.filter((character: any) => character.servers?.global).length;
const jpOnly = unifiedRows.filter((character: any) => character.servers?.jp && !character.servers?.global).length;
console.log(`roster unificado: ${unifiedRows.length} personajes · Global ${inGlobal} · solo JP ${jpOnly}`);

const audiovisual = await readJson('data/media/anime.json');
if (!Array.isArray(audiovisual.entries) || !Array.isArray(audiovisual.characterProfiles) || !audiovisual.source?.revision) {
  fail('media/anime.json: faltan entradas, perfiles o anclaje de revisión.');
} else {
  const missingCharacters = new Set<string>();
  for (const entry of audiovisual.entries) {
    for (const id of entry.characterIds ?? []) if (!unifiedIds.has(id)) missingCharacters.add(id);
  }
  if (missingCharacters.size) warn(`media/anime.json: ${missingCharacters.size} wikilink(s) no resueltos en el roster.`);
  const invalidProfiles = audiovisual.characterProfiles.filter(
    (profile: any) => !unifiedIds.has(profile.characterId) || !profile.synopsis || !profile.sourceUrl || !profile.sourceRevision
  );
  if (invalidProfiles.length) fail(`media/anime.json: ${invalidProfiles.length} sinopsis sin personaje/fuente válida.`);
  console.log(`catálogo audiovisual: ${audiovisual.entries.length} entradas + ${audiovisual.characterProfiles.length} perfiles · revid ${audiovisual.source.revision}`);
}

const manga = await readJson('data/media/manga.json');
const mangaEntries = manga.entries ?? [];
const incompleteManga = mangaEntries.filter(
  (entry: any) => !entry.id || !entry.title || !entry.synopsis || !entry.synopsisEs || !entry.sourceUrl || !entry.serialization
);
const principalManga = mangaEntries.filter((entry: any) => entry.role === 'principal');
if (!Array.isArray(mangaEntries) || !manga.source?.id || incompleteManga.length) {
  fail(`media/manga.json: faltan entradas, campos o identificador de fuente (${incompleteManga.length} incompletas).`);
} else if (principalManga.length !== 1) {
  fail(`media/manga.json: debe haber exactamente una obra principal (hay ${principalManga.length}).`);
}

// Los protagonistas deben existir en el roster y tener un color representativo.
const paleta = await readJson('data/manual/character_colors.json').catch(() => ({ colors: {} }));
const repartoInvalido: string[] = [];
const sinColor: string[] = [];
const solapados: string[] = [];
for (const entry of mangaEntries) {
  const protagonistas: string[] = (entry as any).protagonistas ?? [];
  const secundarios: string[] = (entry as any).secundarios ?? [];
  for (const id of [...protagonistas, ...secundarios]) {
    if (!unifiedIds.has(id)) repartoInvalido.push(`${(entry as any).id}:${id}`);
    if (!paleta.colors?.[id]) sinColor.push(`${(entry as any).id}:${id}`);
  }
  // Un personaje no puede ser protagonista y secundario a la vez: evita inflar el reparto.
  for (const id of protagonistas) if (secundarios.includes(id)) solapados.push(`${(entry as any).id}:${id}`);
  if (!protagonistas.length) warn(`media/manga.json «${(entry as any).id}»: sin protagonista registrado.`);
}
if (repartoInvalido.length) fail(`media/manga.json: reparto inexistente en el roster (${repartoInvalido.join(', ')}).`);
if (solapados.length) fail(`media/manga.json: personaje repetido como protagonista y secundario (${solapados.join(', ')}).`);
if (sinColor.length) warn(`media/manga.json: reparto sin color curado (${sinColor.join(', ')}); se usa color derivado del personaje.`);
console.log(`catálogo manga: ${mangaEntries.length} publicaciones · principal «${principalManga[0]?.title ?? '—'}» · ${Object.keys(paleta.colors ?? {}).length} colores curados`);

// Las portadas de manga deben venir de una ficha oficial declarada y tener su hash registrado.
const tapas = await readJson('api/public/manga/manifest.json').catch(() => ({ portadas: {} }));
const dominios = new Map(
  (mangaEntries as any[])
    .filter((entry: any) => entry.coverPage)
    .map((entry: any) => {
      const dominio = (entry as any).coverPage.dominio;
      const cdn = new URL((entry as any).coverPage.url).hostname;
      return [(entry as any).id, [dominio, cdn]];
    })
);
for (const [id, portada] of Object.entries<any>(tapas.portadas ?? {})) {
  const dominio = dominios.get(id);
  if (!dominio) {
    fail(`manga «${id}» tiene portada pero ninguna ficha de portada declarada.`);
    continue;
  }
  let url;
  try {
    url = new URL(portada.urlOrigen);
  } catch {
    fail(`manga «${id}»: URL de portada inválida.`);
    continue;
  }
  const permitidos: string[] = (dominio ?? []).filter(Boolean);
  const enDominio = permitidos.some(
    (d) => url.hostname === d || url.hostname.endsWith(`.${d}`)
  );
  if (!enDominio) {
    fail(`manga «${id}»: portada servida por «${url.hostname}», fuera de los dominios declarados (${permitidos.join(', ')}).`);
  }
  if (!portada.sha256 || !portada.bytes) fail(`manga «${id}»: portada sin sha256 o tamaño registrado.`);
}
console.log(`portadas manga: ${Object.keys(tapas.portadas ?? {}).length} verificadas`);

const partyDash = await readJson('data/party-dash/party-dash.json');
if (!partyDash.juego?.fuente?.url || !Array.isArray(partyDash.personajes) || !Array.isArray(partyDash.posiblesEnElJuegoSinConfirmar)) {
  fail('party-dash.json: falta metadata de fuente o arrays de personajes.');
} else {
  console.log(`Party Dash: ${partyDash.personajes.length} confirmados · ${partyDash.posiblesEnElJuegoSinConfirmar.length} sin confirmar`);
}

/* --------------------------------- Informe --------------------------------- */

console.log('');
for (const w of warnings) console.warn(`AVISO  ${w}`);
for (const e of errors) console.error(`ERROR  ${e}`);

if (errors.length || (strict && warnings.length)) {
  console.error(`\n✗ Verificación fallida: ${errors.length} error(es), ${warnings.length} aviso(s).`);
  process.exit(1);
}
console.log(`✓ Datos exactos e íntegros (${warnings.length} aviso(s), ninguno bloqueante).`);
