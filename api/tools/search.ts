/**
 * CLI de búsqueda: usa EXACTAMENTE el mismo motor que /v1/search,
 * así lo que ves aquí es lo que devuelve la API.
 *
 * Uso:
 *   npm run search "tokai teio"
 *   npm run search "teio" -- --entity=umamusume --limit=5
 *   npm run search "uphill" -- --json
 */
import { loadStore } from '../src/store.js';
import { search } from '../src/search.js';

const argv = process.argv.slice(2);
const query = argv.find((a) => !a.startsWith('-'));
const flag = (name: string, def?: string) =>
  argv.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=') ?? def;

if (!query) {
  console.error('Uso: npm run search "<texto>" [--entity=skill] [--limit=10] [--json]');
  process.exit(1);
}

const entity = flag('entity');
const limit = Number(flag('limit', '10'));
const asJson = argv.includes('--json');

const store = await loadStore();
const hits = search(store.index, query, limit, entity ? entity.split(',') : undefined);

if (asJson) {
  console.log(JSON.stringify({ query, total: hits.length, data: hits.map((h) => ({ entity: h.entry.entity, id: h.entry.id, name: h.entry.name, score: h.score, exact: h.exact })) }, null, 2));
  process.exit(0);
}

if (!hits.length) {
  console.log(`Sin resultados para «${query}». El índice contiene ${store.index.length} registros.`);
  process.exit(0);
}

const pad = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s.padEnd(n));
console.log(`\n  «${query}»  →  ${hits.length} resultado(s) sobre ${store.index.length} registros\n`);
console.log(`  ${pad('ENTIDAD', 13)}${pad('ID', 13)}${pad('NOMBRE', 40)}${pad('SCORE', 8)}EXACTA`);
console.log(`  ${'─'.repeat(80)}`);
for (const h of hits) {
  console.log(
    `  ${pad(h.entry.entity, 13)}${pad(h.entry.id, 13)}${pad(h.entry.name, 40)}${pad(String(Math.round(h.score)), 8)}${h.exact ? 'sí' : '—'}`
  );
  if (h.entry.subtitle) console.log(`  ${' '.repeat(26)}${pad(h.entry.subtitle, 40)}`);
}
console.log('');
