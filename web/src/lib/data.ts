import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));

async function findRepositoryRoot(): Promise<string> {
  const candidates = [
    process.env.WEB_DATA_ROOT,
    process.cwd(),
    path.resolve(process.cwd(), '..'),
    path.resolve(MODULE_DIR, '..', '..', '..')
  ].filter((candidate): candidate is string => Boolean(candidate));

  for (const candidate of candidates) {
    try {
      await stat(path.join(candidate, 'data', 'dist', 'characters.json'));
      return candidate;
    } catch {
      // Try the next candidate. Astro can bundle this module, so import.meta.url
      // is only a fallback; the project root is normally process.cwd().
    }
  }

  throw new Error('No se encontró data/dist/characters.json. Ejecuta npm run data:build.');
}

export const REPO_ROOT = await findRepositoryRoot();
const DATA_DIR = path.join(REPO_ROOT, 'data');
const DIST_DIR = path.join(DATA_DIR, 'dist');

export interface CharacterVariant {
  cardId: string;
  title: string | null;
  titleJa?: string | null;
  rarity?: number | null;
  aptitudes?: Record<string, string> | null;
  servers?: { jp: boolean; global: boolean };
  releaseDateJp?: string | null;
  releaseDateGlobal?: string | null;
}

export interface Character {
  id: string;
  name: string;
  nameJa?: string | null;
  canonical?: boolean;
  versions: string[];
  servers: { jp: boolean; global: boolean };
  variantCount: number;
  variants: CharacterVariant[];
  distanceAptitudes?: Record<string, string> | null;
  surfaceAptitudes?: Record<string, string> | null;
  mandatoryRaces?: unknown[];
  raceOutcomes?: unknown[];
  uniqueSkill?: string | null;
  heightCm?: number | null;
  birthday?: string | null;
  cv?: string | null;
  releaseDateJp?: string | null;
  releaseDateGlobal?: string | null;
  imagen?: string | null;
  fuentes?: string[];
  _meta?: {
    sourceId?: string;
    file?: string;
    url?: string;
    oldidUrl?: string;
    pinnedSha?: string;
    retrievedAt?: string;
    confidence?: string;
    language?: string;
  };
}

export interface SourceRecord {
  id: string;
  title: string;
  kind?: string;
  origin?: string;
  repo?: string;
  url?: string;
  announcementUrl?: string;
  additionalLinks?: Array<{ title: string; url: string }>;
  pinnedSha?: string;
  confidence?: string;
  license?: string;
  note?: string;
  files?: Array<{ file: string; provides?: string[]; note?: string }>;
  pinnedPages?: Array<{ file: string; title: string; revid: string }>;
}

const readJson = async <T>(file: string): Promise<T> =>
  JSON.parse(await readFile(file, 'utf8')) as T;

export async function getCharacters(): Promise<Character[]> {
  const envelope = await readJson<{ data: Character[] }>(path.join(DIST_DIR, 'characters.json'));
  return envelope.data ?? [];
}

export async function getCharacter(id: string): Promise<Character | undefined> {
  const characters = await getCharacters();
  return characters.find((character) => character.id === id);
}

export async function getSources(): Promise<SourceRecord[]> {
  const registry = await readJson<{ sources: SourceRecord[] }>(path.join(DATA_DIR, 'sources.json'));
  return registry.sources ?? [];
}

export async function getPartyDash() {
  return readJson<{
    juego: {
      titulo: string;
      tituloOriginal: string;
      tipo: string;
      plataformas: string[] | null;
      lanzamiento: string | null;
      anuncio: string | null;
      cobertura: string;
      fuente: {
        fuenteId?: string;
        titulo: string;
        url?: string;
        urlLanzamiento?: string;
        oldidUrl?: string;
        licencia?: string;
        confianza: string;
        nota?: string;
      };
      fuenteApariciones?: { titulo: string; oldidUrl: string; licencia: string; confianza: string };
    };
    notas: string[];
    totalPersonajes: number;
    personajes: Array<{
      id: string | null;
      nombre: string;
      nombreJa: string | null;
      equipo: string | null;
      evidencia: string;
      fuente: { oldidUrl: string; licencia: string };
    }>;
    posiblesEnElJuegoSinConfirmar: Array<{ id: string | null; nombre: string; partyDash: string }>;
    descargo: string;
  }>(path.join(DATA_DIR, 'party-dash', 'party-dash.json'));
}

export async function getAnimeCatalog() {
  return readJson<{
    generatedAt: string;
    source: { id: string; title: string; url: string; oldidUrl: string; revision: string; license: string };
    characterProfiles: Array<{
      characterId: string;
      name: string;
      nameJa: string | null;
      appearances: string;
      synopsis: string;
      sourceUrl: string;
      sourceTitle: string;
      sourceRevision: string;
      license: string;
    }>;
    entries: Array<{
      id: string;
      production: string;
      episode: string | null;
      title: string;
      titleJa: string | null;
      date: string | null;
      summary: string;
      characterIds: string[];
      sourceUrl: string;
    }>;
  }>(path.join(DATA_DIR, 'media', 'anime.json'));
}

/**
 * Colores representativos por umamusume (curaduría visual del proyecto).
 * Se usan para el mosaico del apartado manga; no proceden de una fuente oficial.
 */
export async function getCharacterColors(): Promise<{
  nota: string;
  metodo: string;
  colors: Record<string, { principal: string; acento: string; nombre: string }>;
}> {
  return readJson(path.join(REPO_ROOT, 'data', 'manual', 'character_colors.json'));
}

/** Portadas descargadas de fichas oficiales; solo las que pasaron la validación de dominio y tamaño. */
export async function getMangaCovers(): Promise<{
  politica: string;
  portadas: Record<string, { archivo: string; fuente: string; urlOrigen: string; paginaPortada: string; licencia: string; nota: string }>;
  sinPortada: Array<{ id: string; motivo: string }>;
}> {
  return readJson(path.join(REPO_ROOT, 'api', 'public', 'manga', 'manifest.json')).catch(() => ({ politica: '', portadas: {}, sinPortada: [] }));
}

export async function getMangaCatalog() {
  return readJson<{
    generatedAt: string;
    nota: string;
    source: {
      id: string;
      title: string;
      portalIndex: { url: string; title: string; note: string };
      publisherPages: Array<{ title: string; url: string }>;
      licenseNote: string;
    };
    reparto?: { criterio: string; verificacion: string };
    entries: Array<{
      id: string;
      title: string;
      titleEs: string;
      role: string;
      kind: string;
      protagonistas?: string[];
      secundarios?: string[];
      coverPage?: { titulo: string; url: string; dominio: string; patrones?: string[] };
      authors: string[];
      serialization: string;
      serializationEs: string;
      start?: string;
      startDetail?: string;
      synopsis: string;
      synopsisEs: string;
      sourceUrl: string;
      sourceTitle: string;
      license: string;
    }>;
  }>(path.join(DATA_DIR, 'media', 'manga.json'));
}

export async function getDataGeneratedAt(): Promise<string | null> {
  try {
    const index = await readJson<{ generatedAt?: string }>(path.join(DIST_DIR, 'index.json'));
    return index.generatedAt ?? null;
  } catch {
    return null;
  }
}

export function characterHref(character: Pick<Character, 'id'>): string {
  return `/personajes/${encodeURIComponent(character.id)}/`;
}

export function dateLabel(date: string | null | undefined): string {
  if (!date) return 'Sin fecha verificada';
  return new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`)
  );
}
