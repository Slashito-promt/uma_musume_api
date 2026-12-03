#!/usr/bin/env node
/**
 * data:build — Normaliza data/raw/* (crudo, tal cual viene de la fuente) en
 * entidades canónicas en data/dist/*. Cada registro conserva su trazabilidad
 * (_meta) y se generan slugs/ids estables para búsquedas exactas.
 *
 * Uso: node tools/build.mjs
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const RAW = path.join(ROOT, 'data', 'raw');
const DIST = path.join(ROOT, 'data', 'dist');

const readJson = async (p) => JSON.parse(await readFile(p, 'utf8'));
const manifest = await readJson(path.join(RAW, 'manifest.json'));
const RAW_STEVE = path.join(RAW, 'steve1316');

const fileMeta = (file, sourceId = 'steve1316') => {
  const m = manifest.files[`${sourceId}/${file}`];
  if (!m) throw new Error(`Falta ${sourceId}/${file} en el manifest. Ejecuta primero: npm run data:sync`);
  return {
    sourceId,
    file,
    url: m.url,
    pinnedSha: m.pinnedSha,
    retrievedAt: m.fetchedAt,
    language: m.language,
    confidence: m.confidence
  };
};

/** Los campos anidados de umamusumedb vienen como JSON dentro de cadenas. */
const parseInterno = (v) => {
  if (typeof v !== 'string') return v ?? null;
  try {
    return JSON.parse(v);
  } catch {
    return null;
  }
};

const slug = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const cleanList = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);

/* ---------------------------------- fuentes --------------------------------- */

const traineeCards = await readJson(path.join(RAW_STEVE, 'traineeCards.json'));
const objectives = await readJson(path.join(RAW_STEVE, 'character_objectives.json'));
const presets = await readJson(path.join(RAW_STEVE, 'characterPresets.json'));
const raceOutcomes = await readJson(path.join(RAW_STEVE, 'characters.json'));
const supportCards = await readJson(path.join(RAW_STEVE, 'supportCards.json'));
const supportEvents = await readJson(path.join(RAW_STEVE, 'supports.json'));
const skills = await readJson(path.join(RAW_STEVE, 'skills.json'));
const races = await readJson(path.join(RAW_STEVE, 'races.json'));
const epithets = await readJson(path.join(RAW_STEVE, 'epithets.json'));
const scenarios = await readJson(path.join(RAW_STEVE, 'scenarios.json'));
const dataVersion = await readJson(path.join(RAW_STEVE, 'data_version.json'));

/* ------------------------------- construcción ------------------------------- */

const build = {
  umamusume: [],
  jpCharacters: [],
  characters: [],
  supportCards: [],
  skills: [],
  races: [],
  epithets: [],
  scenarios: []
};

// 1) Umamusume: canónica por personaje, con sus variantes (cartas) + carreras obligatorias.
const variantsByName = new Map();
for (const [cardId, card] of Object.entries(traineeCards)) {
  const name = card.name;
  if (!variantsByName.has(name)) variantsByName.set(name, []);
  variantsByName.get(name).push({
    cardId,
    title: card.title ?? null,
    aptitudes: card.aptitudes,
    growth: card.growth
  });
}
for (const [name, variants] of variantsByName) {
  const obj = objectives[name] ?? null;
  const preset = presets[name] ?? null;
  const outcomes = raceOutcomes[name] ?? null;
  build.umamusume.push({
    id: slug(name),
    name,
    variantCount: variants.length,
    variants,
    distanceAptitudes: preset?.distanceAptitudes ?? null,
    surfaceAptitudes: preset?.surfaceAptitudes ?? null,
    mandatoryRaces: obj?.mandatoryRaces ?? [],
    raceOutcomes: outcomes
      ? Object.entries(outcomes).map(([outcome, effects]) => ({ outcome, effects: cleanList(effects) }))
      : [],
    _meta: { ...fileMeta('traineeCards.json'), joinedFrom: ['traineeCards.json', 'character_objectives.json', 'characterPresets.json', 'characters.json'] }
  });
}
build.umamusume.sort((a, b) => a.name.localeCompare(b.name));

// 1b) Personajes que todavía no están en la base: la fuente `umamusumedb` cubre los dos
// servidores (jp y global), así que de ahí salen las umamusume que sólo existen en JP.
// No se mezclan con las canónicas: son otra entidad con su propia procedencia.
{
  const remotoPath = path.join(RAW, 'umamusumedb', 'characters.json');
  const remoto = await readJson(remotoPath).catch(() => null);
  if (!remoto) {
    console.warn('· Sin data/raw/umamusumedb/characters.json: no se construyen personajes JP. Ejecuta: npm run data:sync');
  } else {
    const conocidos = new Set(build.umamusume.map((u) => u.name.toLowerCase()));
    const idsConocidos = new Set(build.umamusume.flatMap((u) => u.variants.map((v) => String(v.cardId))));

    const porBase = new Map();
    for (const carta of remoto) {
      const base = carta.base_name_en;
      if (!base) continue;
      const idTarjeta = String(carta.card_id ?? '');
      // Si alguna de sus variantes ya está en la base canónica, el personaje ya lo tenemos.
      if (idsConocidos.has(idTarjeta)) continue;
      if (!porBase.has(base)) porBase.set(base, []);
      porBase.get(base).push(carta);
    }

    for (const [base, cartas] of porBase) {
      if (conocidos.has(base.toLowerCase())) continue;
      const primera = cartas[0];
      const aptitudes = parseInterno(primera.aptitudes) ?? {};
      const jp = String(primera.name_jp ?? '').replace(/[（(][^）)]*[）)]/g, '').trim();
      const fechaGlobal = cartas.map((c) => c.release_date_global).filter(Boolean).sort()[0] ?? null;
      const fechaJp = cartas.map((c) => c.release_date_jp).filter(Boolean).sort()[0] ?? null;

      build.jpCharacters.push({
        id: slug(base),
        name: base,
        nameJa: jp || null,
        variantCount: cartas.length,
        variants: cartas.map((c) => ({
          cardId: String(c.card_id ?? ''),
          title: c.title_en ?? null,
          titleJa: c.title_jp ?? null,
          rarity: c.rarity ?? null,
          aptitudes: parseInterno(c.aptitudes)
        })),
        surfaceAptitudes: aptitudes.turf || aptitudes.dirt
          ? { Turf: aptitudes.turf ?? null, Dirt: aptitudes.dirt ?? null }
          : null,
        servers: { jp: true, global: Boolean(fechaGlobal) },
        releaseDateJp: fechaJp,
        releaseDateGlobal: fechaGlobal,
        uniqueSkill: parseInterno(primera.unique_skill)?.name_en ?? null,
        imagen: null, // aún no hay ilustración oficial local: la tarjeta lo indica
        _meta: fileMeta('characters.json', 'umamusumedb')
      });
    }
    build.jpCharacters.sort((a, b) => a.name.localeCompare(b.name));
  }
}

// 1c) Rostero unificado de personajes: una sola entidad con las DOS versiones del juego
// (Global y JP). Cada personaje declara en qué versión está, y cada variante también.
{
  const remoto = await readJson(path.join(RAW, 'umamusumedb', 'characters.json')).catch(() => null);
  const porCarta = new Map();
  if (remoto) for (const c of remoto) porCarta.set(String(c.card_id ?? ''), c);

  const arteGlobal = await readJson(path.join(ROOT, 'api', 'public', 'umas', 'manifest.json')).catch(() => ({ imagenes: {} }));
  const arteJp = await readJson(path.join(ROOT, 'api', 'public', 'umas', 'manifest-jp.json')).catch(() => ({ imagenes: {} }));
  const clave = (s) => slug(s).replace(/-/g, '');

  const unificados = new Map();

  // Personajes del cliente (Global): ricos en objetivos, aptitudes y carreras.
  for (const u of build.umamusume) {
    const variantes = u.variants.map((v) => {
      const rem = porCarta.get(String(v.cardId));
      const releaseDateJp = rem?.release_date_jp ?? null;
      const releaseDateGlobal = rem?.release_date_global ?? null;
      return {
        cardId: String(v.cardId),
        title: v.title ?? rem?.title_en ?? null,
        titleJa: rem?.title_jp ?? null,
        rarity: rem?.rarity ?? null,
        aptitudes: v.aptitudes ?? parseInterno(rem?.aptitudes),
        servers: { jp: true, global: Boolean(releaseDateGlobal) },
        releaseDateJp,
        releaseDateGlobal
      };
    });

    const primera = porCarta.get(String(u.variants[0]?.cardId ?? ''));
    const enGlobal = variantes.some((v) => v.servers.global);
    const fechasJp = variantes.map((v) => v.releaseDateJp).filter(Boolean).sort();
    const fechasGlobal = variantes.map((v) => v.releaseDateGlobal).filter(Boolean).sort();
    const arte = arteGlobal.imagenes?.[u.id] ?? null;

    unificados.set(clave(u.name), {
      id: u.id,
      name: u.name,
      nameJa: primera?.name_jp?.replace(/[（(][^）)]*[）)]/g, '').trim() ?? null,
      canonical: true,
      versions: enGlobal ? ['jp', 'global'] : ['jp'],
      servers: { jp: true, global: enGlobal },
      variantCount: variantes.length,
      variants: variantes,
      distanceAptitudes: u.distanceAptitudes ?? null,
      surfaceAptitudes: u.surfaceAptitudes ?? null,
      mandatoryRaces: u.mandatoryRaces ?? [],
      raceOutcomes: u.raceOutcomes ?? [],
      uniqueSkill: parseInterno(primera?.unique_skill)?.name_en ?? null,
      heightCm: primera?.height_cm ?? null,
      birthday: primera?.birthday ?? null,
      cv: primera?.cv ?? null,
      releaseDateJp: fechasJp[0] ?? null,
      releaseDateGlobal: fechasGlobal[0] ?? null,
      imagen: arte?.archivo ?? null,
      fuentes: remoto ? ['steve1316', 'umamusumedb'] : ['steve1316'],
      _meta: fileMeta('traineeCards.json')
    });
  }

  // Personajes que hoy sólo existen en JP (de umamusumedb, MIT).
  for (const c of build.jpCharacters) {
    const k = clave(c.name);
    if (unificados.has(k)) continue;
    const arte = arteJp.imagenes?.[c.id] ?? null;
    unificados.set(k, {
      id: c.id,
      name: c.name,
      nameJa: c.nameJa ?? null,
      canonical: false,
      versions: ['jp'],
      servers: c.servers ?? { jp: true, global: false },
      variantCount: c.variantCount,
      variants: (c.variants ?? []).map((v) => ({
        cardId: v.cardId,
        title: v.title ?? null,
        titleJa: v.titleJa ?? null,
        rarity: v.rarity ?? null,
        aptitudes: v.aptitudes ?? null,
        servers: { jp: true, global: false },
        releaseDateJp: c.releaseDateJp ?? null,
        releaseDateGlobal: null
      })),
      distanceAptitudes: null,
      surfaceAptitudes: c.surfaceAptitudes ?? null,
      mandatoryRaces: [],
      raceOutcomes: [],
      uniqueSkill: c.uniqueSkill ?? null,
      heightCm: null,
      birthday: null,
      cv: null,
      releaseDateJp: c.releaseDateJp ?? null,
      releaseDateGlobal: null,
      imagen: arte?.archivo ?? null,
      fuentes: ['umamusumedb'],
      _meta: c._meta
    });
  }

  build.characters = [...unificados.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// 2) Cartas de apoyo + sus eventos (unión por nombre del personaje de apoyo).
for (const [cardId, card] of Object.entries(supportCards)) {
  const events = supportEvents[card.name];
  build.supportCards.push({
    id: cardId,
    name: card.name,
    title: card.title ?? null,
    type: card.type,
    rarity: card.rarity,
    events: events
      ? Object.entries(events).map(([title, options]) => ({ title, options: cleanList(options) }))
      : [],
    hasEvents: Boolean(events),
    _meta: { ...fileMeta('supportCards.json'), joinedFrom: ['supportCards.json', 'supports.json'] }
  });
}
build.supportCards.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));

// 3) Habilidades.
for (const skill of Object.values(skills)) {
  build.skills.push({
    id: String(skill.id),
    name: skill.name_en ?? Object.keys(skill)[0],
    description: skill.desc_en ?? null,
    cost: skill.cost ?? null,
    iconId: skill.icon_id ?? null,
    evaluationPoints: skill.eval_pt ?? null,
    condition: skill.condition ?? null,
    precondition: skill.precondition || null,
    inherited: Boolean(skill.inherited),
    communityTier: skill.community_tier ?? null,
    upgrade: skill.upgrade ?? null,
    downgrade: skill.downgrade ?? null,
    _meta: fileMeta('skills.json')
  });
}
build.skills.sort((a, b) => a.name.localeCompare(b.name));

// 4) Carreras.
for (const [key, race] of Object.entries(races)) {
  build.races.push({
    id: slug(key),
    key,
    name: race.name,
    date: race.date ?? null,
    track: race.raceTrack ?? null,
    course: race.course ?? null,
    direction: race.direction ?? null,
    grade: race.grade ?? null,
    terrain: race.terrain ?? null,
    distanceType: race.distanceType ?? null,
    distanceMeters: race.distanceMeters ?? null,
    fans: race.fans ?? null,
    turnNumber: race.turnNumber ?? null,
    formatted: race.nameFormatted ?? null,
    _meta: fileMeta('races.json')
  });
}
build.races.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));

// 5) Epítetos.
for (const value of Object.values(epithets)) {
  const name = value.name;
  build.epithets.push({
    id: slug(name),
    name,
    bulletPoints: cleanList(value.bullet_points),
    characters: cleanList(value.characters),
    scenarios: cleanList(value.scenarios),
    matchers: cleanList(value.matchers),
    _meta: fileMeta('epithets.json')
  });
}
build.epithets.sort((a, b) => a.name.localeCompare(b.name));

// 6) Escenarios y sus eventos.
for (const [name, events] of Object.entries(scenarios)) {
  build.scenarios.push({
    id: slug(name),
    name,
    eventCount: Object.keys(events).length,
    events: Object.entries(events).map(([title, options]) => ({ title, options: cleanList(options) })),
    _meta: fileMeta('scenarios.json')
  });
}

/* ---------------------------------- caballos reales --------------------------------- */

const enManifest = await readJson(path.join(RAW, 'wikipedia-en', 'manifest.json'), { files: {} });
const jaManifest = await readJson(path.join(RAW, 'wikipedia-ja', 'manifest.json'), { files: {} });

const antesDelPunto = (v) => String(v ?? '').split('·')[0].trim() || null;
const sinPais = (v) => String(v ?? '').replace(/\((?:USA|JPN|GB|IRE|FR|GER|NZ|AUS|CAN|ITY)\)/gi, '').trim() || null;
const fechaEn = (v) => /\d{4}-\d{2}-\d{2}/.exec(String(v ?? ''))?.[0] ?? null;
const primerNumero = (v) => {
  const m = /(\d[\d,]*)/.exec(String(v ?? ''));
  return m ? Number(m[1].replace(/,/g, '')) : null;
};
const parsearRecord = (v) => {
  const m = /(\d+)\s*:\s*(\d+)\s*-\s*(\d+)\s*-\s*(\d+)/.exec(String(v ?? ''));
  return m ? { starts: +m[1], wins: +m[2], seconds: +m[3], thirds: +m[4] } : null;
};
// Cruce con el calendario del juego: enlaza la victoria con /v1/races si el nombre coincide.
const carreraKey = (n) => String(n).toLowerCase().replace(/[^a-z0-9]/g, '');
const carrerasPorNombre = new Map();
for (const r of build.races) {
  const k = carreraKey(r.name);
  if (!carrerasPorNombre.has(k)) carrerasPorNombre.set(k, []);
  carrerasPorNombre.get(k).push(r.id);
}

const build2 = { horses: [] };

for (const uma of build.umamusume) {
  const enF = enManifest.files?.[uma.id];
  const jaF = jaManifest.files?.[uma.id];
  if (!enF && !jaF) continue;

  const enDoc = enF?.hasInfobox ? await readJson(path.join(RAW, 'wikipedia-en', `${uma.id}.json`), null) : null;
  const jaDoc = jaF?.hasInfobox ? await readJson(path.join(RAW, 'wikipedia-ja', `${uma.id}.json`), null) : null;
  const en = enDoc?.fields ?? {};
  const ja = jaDoc?.fields ?? {};
  const resumen = enDoc?.summary ?? null;

  const nacimientoRaw = en.foaled ?? null;
  const nacimiento = fechaEn(nacimientoRaw);
  const lugarNacimiento = nacimientoRaw && nacimientoRaw.includes('·') ? nacimientoRaw.split('·').slice(1).join('·').trim() : null;

  const victorias = String(en.majorWinsRaw ?? '')
    .split('·')
    .map((p) => p.trim())
    .filter((p) => p && !/wins?:\s*$/i.test(p))
    .map((p) => {
      const nombre = p.replace(/\(.*\)\s*$/, '').trim();
      const anios = [...p.matchAll(/\(([^)]+)\)/g)]
        .flatMap((m) => m[1].split(','))
        .map((a) => Number(a.trim()))
        .filter((n) => Number.isFinite(n) && n > 1900);
      const coincide = carrerasPorNombre.get(carreraKey(nombre)) ?? [];
      return {
        name: nombre,
        years: anios,
        raceId: coincide[0] ?? null,
        raceCount: coincide.length,
        raceUrl: coincide.length ? `/v1/races?name=${encodeURIComponent(nombre)}` : null
      };
    })
    .filter((v) => v.name);

  const horse = {
    id: uma.id,
    umaId: uma.id,
    name: antesDelPunto(en.name) ?? uma.name,
    nameJa: ja.nameJa ?? enDoc?.jaTitle ?? null,
    sex: en.sex ?? ja.sexJa ?? null,
    colour: en.colour ?? ja.colourJa ?? null,
    country: en.country ?? ja.countryJa ?? null,
    foaled: nacimiento ?? fechaEn(ja.foaledJa),
    died: fechaEn(ja.diedJa),
    birthplace: lugarNacimiento,
    sire: sinPais(en.sire) ?? null,
    sireJa: ja.sireJa ?? null,
    grandsire: sinPais(en.grandsire) ?? null,
    dam: sinPais(en.dam) ?? null,
    damJa: ja.damJa ?? null,
    damsire: sinPais(en.damsire) ?? null,
    damsireJa: ja.damsireJa ?? null,
    breeder: en.breeder ?? null,
    breederJa: ja.breederJa ?? null,
    owner: en.owner ?? null,
    ownerJa: ja.ownerJa ?? null,
    trainer: en.trainer ?? null,
    trainerJa: ja.trainerJa ?? null,
    jockey: en.jockey ?? null,
    record: parsearRecord(en.record ?? ja.recordJa),
    earningsJpy: primerNumero(en.earnings),
    majorWins: victorias,
    majorWinsJa: ja.majorWinsJa ?? null,
    awards: en.awards ?? null,
    honours: en.honours ?? null,
    summary: resumen,
    source: enDoc && jaDoc ? 'both' : enDoc ? 'wikipedia-en' : 'wikipedia-ja',
    fuentes: {
      wikipediaEn: enDoc ? { title: enDoc.title, revid: enDoc.revid, url: enDoc.url, oldidUrl: enDoc.oldidUrl } : null,
      wikipediaJa: jaDoc ? { title: jaDoc.title, revid: jaDoc.revid, url: jaDoc.url, oldidUrl: jaDoc.oldidUrl } : null
    },
    _meta: null
  };
  horse._meta = {
    sourceId: horse.source,
    file: horse.source === 'wikipedia-ja' ? 'wikipedia-ja/*.json' : 'wikipedia-en/*.json',
    url: horse.fuentes.wikipediaEn?.oldidUrl ?? horse.fuentes.wikipediaJa?.oldidUrl ?? null,
    pinnedSha: String(horse.fuentes.wikipediaEn?.revid ?? horse.fuentes.wikipediaJa?.revid ?? ''),
    retrievedAt: enF?.fetchedAt ?? jaF?.fetchedAt ?? null,
    language: horse.source === 'both' ? 'en+ja' : horse.source === 'wikipedia-ja' ? 'ja' : 'en',
    confidence: 'medium'
  };

  build2.horses.push(horse);
  uma.realHorse = horse;
}

build.horses = build2.horses;

// Toda umamusume debe llevar la clave `realHorse`: si la fuente no tiene ficha del
// caballo real, vale null. Sin esto la validación del esquema rechaza la respuesta entera.
for (const uma of build.umamusume) {
  if (!('realHorse' in uma)) uma.realHorse = null;
}

/* ---------------------------------- salida ---------------------------------- */

await mkdir(DIST, { recursive: true });
const generatedAt = new Date().toISOString();
const envelope = (entity, data, source) => ({
  entity,
  count: data.length,
  generatedAt,
  sources: source,
  data
});

const written = [];
for (const [entity, data] of Object.entries(build)) {
  const files = [...new Set(data.flatMap((r) => r._meta?.joinedFrom ?? [r._meta?.file]))].filter(Boolean);
  // Los caballos no salen del manifest de `data:sync`, sino del de `data:sync-horses`.
  const metaSeguro = (f) => {
    try {
      return fileMeta(f);
    } catch {
      return { sourceId: 'wikipedia', file: f, url: 'https://umamusume.jp/character/', pinnedSha: '', retrievedAt: generatedAt, language: 'en+ja', confidence: 'medium' };
    }
  };
  await writeFile(
    path.join(DIST, `${entity}.json`),
    JSON.stringify(envelope(entity, data, files.map(metaSeguro)), null, 2),
    'utf8'
  );
  written.push({ entity, count: data.length, sourceFiles: files });
}

const index = {
  generatedAt,
  tool: 'tools/build.mjs',
  gameDataVersion: {
    declared: dataVersion.version ?? null,
    label: dataVersion.label ?? null,
    minAppVersion: dataVersion.minAppVersion ?? null
  },
  entities: written,
  totalRecords: written.reduce((n, e) => n + e.count, 0)
};
await writeFile(path.join(DIST, 'index.json'), JSON.stringify(index, null, 2), 'utf8');

console.log('Entidades construidas → data/dist/');
for (const e of written) console.log(`  · ${e.entity.padEnd(13)} ${String(e.count).padStart(4)} registros   [${e.sourceFiles.join(', ')}]`);
console.log(`\nTotal: ${index.totalRecords} registros · datos del juego: ${index.gameDataVersion.label} (${index.gameDataVersion.declared})`);
