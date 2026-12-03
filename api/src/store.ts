import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Static } from '@sinclair/typebox';
import {
  Epithet,
  Horse,
  Race,
  Scenario,
  Skill,
  SupportCard,
  Umamusume,
  type AptitudeRank as _AptitudeRank
} from './schemas.js';
import { buildIndex, type IndexedEntry } from './search.js';

export type UmamusumeT = Static<typeof Umamusume>;
export type SupportCardT = Static<typeof SupportCard>;
export type SkillT = Static<typeof Skill>;
export type RaceT = Static<typeof Race>;
export type EpithetT = Static<typeof Epithet>;
export type ScenarioT = Static<typeof Scenario>;
export type HorseT = Static<typeof Horse>;

interface Envelope<T> {
  entity: string;
  count: number;
  generatedAt: string;
  sources: unknown[];
  data: T[];
}

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DIST = path.join(ROOT, 'data', 'dist');

async function loadJson<T>(rel: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(path.join(DIST, rel), 'utf8')) as T;
  } catch {
    return fallback;
  }
}

const loadEntity = async <T>(entity: string): Promise<Envelope<T>> =>
  (await loadJson<Envelope<T>>(`${entity}.json`, { entity, count: 0, generatedAt: '', sources: [], data: [] }));

export interface Store {
  ready: boolean;
  generatedAt: string;
  meta: Record<string, unknown>;
  characters: Array<Record<string, any> & { id: string }>;
  umamusume: UmamusumeT[];
  horses: HorseT[];
  supportCards: SupportCardT[];
  skills: SkillT[];
  races: RaceT[];
  epithets: EpithetT[];
  scenarios: ScenarioT[];
  byId: {
    characters: Map<string, Record<string, any> & { id: string }>;
    umamusume: Map<string, UmamusumeT>;
    supportCards: Map<string, SupportCardT>;
    skills: Map<string, SkillT>;
    races: Map<string, RaceT>;
    epithets: Map<string, EpithetT>;
    scenarios: Map<string, ScenarioT>;
    horses: Map<string, HorseT>;
  };
  index: IndexedEntry[];
  counts: Record<string, number>;
  entityNames: string[];
  /** Página web de consulta (public/index.html) y logo oficial, servidos por la propia API. */
  page: string | null;
  logo: Buffer | null;
}

const empty: Store = {
  ready: false,
  generatedAt: '',
  meta: {},
  characters: [],
  umamusume: [],
  horses: [],
  supportCards: [],
  skills: [],
  races: [],
  epithets: [],
  scenarios: [],
  byId: {
    characters: new Map(),
    umamusume: new Map(),
    horses: new Map(),
    supportCards: new Map(),
    skills: new Map(),
    races: new Map(),
    epithets: new Map(),
    scenarios: new Map()
  },
  index: [],
  counts: {},
  entityNames: [],
  page: null,
  logo: null
};

/** Alias opcionales (ES/JP/apodos) en data/manual/character_aliases.json */
async function loadAliases(): Promise<Record<string, string[]>> {
  const p = path.resolve(import.meta.dirname, '..', '..', 'data', 'manual', 'character_aliases.json');
  try {
    return JSON.parse(await readFile(p, 'utf8'));
  } catch {
    return {};
  }
}

/**
 * La página web se publica con `npm run web:publish` en `api/public/site`.
 * Si aún no se publicó, se sirve la página anterior para no dejar la API sin interfaz.
 */
async function cargarPagina(): Promise<string | null> {
  const publicada = path.join(ROOT, 'api', 'public', 'site', 'index.html');
  const anterior = path.join(ROOT, 'api', 'public', 'index.html');
  return readFile(publicada, 'utf8')
    .catch(() => readFile(anterior, 'utf8'))
    .catch(() => null);
}

export async function loadStore(): Promise<Store> {
  const [indexDoc, charactersDoc, u, sc, sk, ra, ep, sn, ho, aliases, page, logo] = await Promise.all([
    loadJson<Record<string, unknown>>('index.json', {}),
    loadJson<{ data?: Array<Record<string, any> & { id: string }> }>('characters.json', { data: [] }),
    loadEntity<UmamusumeT>('umamusume'),
    loadEntity<SupportCardT>('supportCards'),
    loadEntity<SkillT>('skills'),
    loadEntity<RaceT>('races'),
    loadEntity<EpithetT>('epithets'),
    loadEntity<ScenarioT>('scenarios'),
    loadEntity<HorseT>('horses'),
    loadAliases(),
    cargarPagina().catch(() => null) as Promise<string | null>,
    readFile(path.join(ROOT, 'api', 'public', 'logo.png')).catch(() => null) as Promise<Buffer | null>
  ]);

  const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));

  const corpus = [
    ...u.data.map((e) => ({
      entity: 'umamusume',
      id: e.id,
      name: e.name,
      subtitle: e.variants[0]?.title ?? null,
      extra: e.variants.map((v) => v.title ?? '').filter(Boolean)
    })),
    ...sc.data.map((e) => ({
      entity: 'supportCard',
      id: e.id,
      name: e.name,
      subtitle: `${e.rarity} ${e.type}${e.title ? ` ${e.title}` : ''}`,
      extra: e.title ? [e.title] : undefined
    })),
    ...sk.data.map((e) => ({
      entity: 'skill',
      id: e.id,
      name: e.name,
      subtitle: e.cost != null ? `${e.cost} SP` : null,
      extra: e.description ? [e.description] : undefined
    })),
    ...ra.data.map((e) => ({
      entity: 'race',
      id: e.id,
      name: e.name,
      subtitle: e.formatted ?? null,
      extra: e.date ? [e.date] : undefined
    })),
    ...ep.data.map((e) => ({
      entity: 'epithet',
      id: e.id,
      name: e.name,
      subtitle: e.characters.join(', ') || null,
      extra: e.bulletPoints
    })),
    ...ho.data.map((e) => ({
      entity: 'horse',
      id: e.id,
      name: e.name,
      subtitle: e.sire ? `hijo de ${e.sire}` : null,
      extra: [e.nameJa, e.summary].filter((x): x is string => Boolean(x))
    })),
    ...sn.data.map((e) => ({
      entity: 'scenario',
      id: e.id,
      name: e.name,
      subtitle: `${e.eventCount} eventos`,
      extra: e.events.map((ev) => ev.title)
    }))
  ];

  return {
    ready: Boolean(u.data.length),
    generatedAt: String(indexDoc.generatedAt ?? ''),
    meta: indexDoc,
    characters: charactersDoc.data ?? [],
    umamusume: u.data,
    horses: ho.data,
    supportCards: sc.data,
    skills: sk.data,
    races: ra.data,
    epithets: ep.data,
    scenarios: sn.data,
    byId: {
      characters: byId(charactersDoc.data ?? []),
      umamusume: byId(u.data),
      horses: byId(ho.data),
      supportCards: byId(sc.data),
      skills: byId(sk.data),
      races: byId(ra.data),
      epithets: byId(ep.data),
      scenarios: byId(sn.data)
    },
    index: buildIndex(corpus, aliases),
    counts: {
      characters: charactersDoc.data?.length ?? 0,
      umamusume: u.data.length,
      horse: ho.data.length,
      supportCard: sc.data.length,
      skill: sk.data.length,
      race: ra.data.length,
      epithet: ep.data.length,
      scenario: sn.data.length
    },
    entityNames: ['characters', 'umamusume', 'horse', 'supportCard', 'skill', 'race', 'epithet', 'scenario'],
    page,
    logo
  };
}

export const EMPTY_STORE = empty;

/* ------------------------------ Utilidades -------------------------------- */

export const APTITUDE_ORDER = ['S', 'A', 'B', 'C', 'D', 'E', 'F', 'G'];

/** true si `letter` es igual o mejor que `min` (S es la mejor). */
export function meetsAptitude(letter: string | null | undefined, min: string): boolean {
  if (!letter) return false;
  const a = APTITUDE_ORDER.indexOf(letter.toUpperCase());
  const b = APTITUDE_ORDER.indexOf(min.toUpperCase());
  if (a < 0 || b < 0) return false;
  return a <= b;
}

export function paginate<T>(rows: T[], limit: number, offset: number) {
  return { total: rows.length, limit, offset, data: rows.slice(offset, offset + limit) };
}

/** Comparación textual tolerante: minúsculas, sin acentos ni puntuación. */
export const norm = (s: string | null | undefined): string =>
  (s ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export const equalsFold = (a: string, b: string) => norm(a) === norm(b);
export const containsFold = (haystack: string, needle: string) => norm(haystack).includes(norm(needle));
