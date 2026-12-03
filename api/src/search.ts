/**
 * Núcleo de búsqueda: normalización determinista + ranking explícito.
 * Se usa tanto en la API (`/search`) como en el CLI (`npm run search`),
 * de modo que lo que ves en consola es exactamente lo que devuelve la API.
 */

export const strip = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

export const squash = (s: string): string => strip(s).replace(/[^a-z0-9]+/g, '');

export const tokens = (s: string): string[] =>
  strip(s)
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(Boolean);

/** Distancia de Levenshtein acotada (sólo se usa con palabras cortas). */
function levenshtein(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let last = prev[0]!;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j]!;
      prev[j] = Math.min(
        prev[j]! + 1,
        prev[j - 1]! + 1,
        last + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      last = tmp;
    }
  }
  return prev[b.length]!;
}

export interface CorpusEntry {
  entity: string;
  id: string;
  name: string;
  subtitle?: string | null;
  /** Campos extra en los que se permite buscar (descripciones, títulos...). */
  extra?: string[];
}

export interface IndexedEntry extends CorpusEntry {
  _name: string;
  _compact: string;
  _aliasCompacts: string[];
  /** Alias normalizados SIN pérdida de caracteres no latinos (japonés, español...). */
  _aliasesFold: string[];
  _tokenSet: Set<string>;
}

export interface AliasMap {
  [entityIdOrName: string]: string[];
}

export function buildIndex(entries: CorpusEntry[], aliases: AliasMap = {}): IndexedEntry[] {
  return entries.map((e) => {
    const aliasList = aliases[e.name] ?? aliases[e.id] ?? [];
    return {
      ...e,
      _name: strip(e.name),
      _compact: squash(e.name),
      _aliasCompacts: aliasList.map(squash).filter(Boolean),
      _aliasesFold: aliasList.map((a) => strip(a).trim()).filter(Boolean),
      _tokenSet: new Set(tokens(e.name))
    };
  });
}

/** ¿Coinciden todos los términos de la consulta como prefijo de algún token de un alias? */
const aliasHit = (entry: IndexedEntry, qTokens: string[]): boolean => {
  if (!entry._aliasesFold.length || !qTokens.length) return false;
  const aliasTokens = entry._aliasesFold.flatMap(tokens);
  return qTokens.every((qt) => aliasTokens.some((t) => t.startsWith(qt)));
};

export interface Scored<T> {
  entry: T;
  score: number;
  exact: boolean;
  matched: string[];
}

/**
 * Puntúa una entrada frente a una consulta. Rangos:
 *   1000  coincidencia exacta (o alias exacto)
 *    700  prefijo del nombre completo
 *    400  prefijo de algún token, proporcional al peso del token
 *    250  subcadena dentro del nombre
 *     90  tolerancia a erratas (Levenshtein ≤ 1) en tokens de 4+ caracteres
 *     60  coincidencia en descripción/campos extra
 */
export function scoreEntry(entry: IndexedEntry, query: string): Scored<IndexedEntry> | null {
  const q = strip(query).trim();
  if (!q) return null;
  const qCompact = squash(q);
  const qTokens = tokens(q);

  let score = 0;
  const matched: string[] = [];
  let exact = false;

  // Un alias se considera exacto comparando sin mayúsculas ni acentos, pero SIN
  // eliminar caracteres no latinos: así «ハルウララ» y «Haru Urara» son el mismo alias.
  if (entry._name === q || entry._aliasesFold.includes(q)) {
    score = 1000;
    exact = true;
    matched.push('name');
  } else if (aliasHit(entry, qTokens)) {
    score = 700;
    matched.push('alias');
  } else if (qCompact.length >= 3 && entry._compact.startsWith(qCompact)) {
    score = 700;
    matched.push('name');
  } else {
    for (const qt of qTokens) {
      const hit = [...entry._tokenSet].some((t) => t.startsWith(qt));
      if (hit) {
        score += 400 / qTokens.length;
        matched.push('name');
        continue;
      }
      const fuzzy = [...entry._tokenSet].some((t) => t.length >= 4 && qt.length >= 4 && levenshtein(t, qt, 1) <= 1);
      if (fuzzy) {
        score += 90 / qTokens.length;
        matched.push('name~');
      }
    }
    if (score === 0 && entry._name.includes(strip(q))) {
      score = 250;
      matched.push('name');
    }
  }

  if (score === 0 && entry.extra?.length) {
    for (const e of entry.extra) {
      const hay = strip(e);
      if (hay.includes(strip(q))) {
        score = 60;
        matched.push('description');
        break;
      }
    }
  }

  if (score === 0) return null;
  if (entry.subtitle && strip(entry.subtitle).includes(strip(q))) {
    score += 10;
    matched.push('subtitle');
  }
  return { entry, score, exact, matched: [...new Set(matched)] };
}

export function search(entries: IndexedEntry[], query: string, limit = 20, entities?: string[]): Scored<IndexedEntry>[] {
  const pool = entities?.length ? entries.filter((e) => entities.includes(e.entity)) : entries;
  const out: Scored<IndexedEntry>[] = [];
  for (const entry of pool) {
    const s = scoreEntry(entry, query);
    if (s) out.push(s);
  }
  out.sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name) || a.entry.id.localeCompare(b.entry.id));
  return out.slice(0, limit);
}
