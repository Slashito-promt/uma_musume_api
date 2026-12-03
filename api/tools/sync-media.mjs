#!/usr/bin/env node
/**
 * media:sync — Descarga de Wikipedia (EN/JA) las páginas del apartado audiovisual.
 *
 * Cada página queda anclada a una revisión (`revid`) guardada en su JSON y en
 * data/raw/wikipedia-media/manifest.json, igual que se hace con los caballos reales.
 *
 * Uso:
 *   node api/tools/sync-media.mjs
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const RAW = path.join(ROOT, 'data', 'raw', 'wikipedia-media');
const MANIFIESTO = path.join(RAW, 'manifest.json');

const PAGINAS = [
  { id: 'episodes', lang: 'en', title: 'List of Umamusume: Pretty Derby episodes' },
  { id: 'tvseries', lang: 'en', title: 'Umamusume: Pretty Derby (TV series)' },
  { id: 'characters', lang: 'en', title: 'List of Umamusume: Pretty Derby characters' },
  { id: 'cinderella', lang: 'en', title: 'Umamusume: Cinderella Gray' },
  { id: 'tvseries-ja', lang: 'ja', title: 'ウマ娘 プリティーダービー (テレビアニメ)' }
];

const wikitexto = async (lang, title) => {
  const u =
    `https://${lang}.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content|ids` +
    `&rvslots=main&format=json&titles=${encodeURIComponent(title)}`;
  const r = await fetch(u, { headers: { 'user-agent': 'uma-musume-api/0.1 (+media sync)' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json();
  const pagina = Object.values(j.query.pages)[0];
  const rev = pagina.revisions[0];
  return { revid: rev.revid, texto: rev.slots.main['*'] };
};

await mkdir(RAW, { recursive: true });
const previo = await readFile(MANIFIESTO, 'utf8')
  .then(JSON.parse)
  .catch(() => ({ paginas: {} }));

const resultados = {};
let cambios = 0;
for (const p of PAGINAS) {
  try {
    const { revid, texto } = await wikitexto(p.lang, p.title);
    const antes = previo.paginas?.[p.id]?.revid;
    const estado = antes == null ? 'NUEVO' : String(antes) === String(revid) ? 'IGUAL' : 'CAMBIÓ';
    if (estado !== 'IGUAL') cambios += 1;
    await writeFile(
      path.join(RAW, `${p.id}.json`),
      JSON.stringify({ id: p.id, lang: p.lang, title: p.title, revid, fetchedAt: new Date().toISOString(), wikitext: texto }, null, 2),
      'utf8'
    );
    resultados[p.id] = {
      id: p.id,
      lang: p.lang,
      title: p.title,
      revid,
      revidAnterior: antes ?? null,
      estado,
      bytes: Buffer.byteLength(texto),
      url: `https://${p.lang}.wikipedia.org/wiki/${encodeURIComponent(p.title)}`,
      oldidUrl: `https://${p.lang}.wikipedia.org/w/index.php?oldid=${revid}`,
      fetchedAt: new Date().toISOString()
    };
    console.log(`${estado === 'IGUAL' ? '·' : '✓'} ${p.id.padEnd(12)} revid ${revid}  ${estado}  ${String(resultados[p.id].bytes).padStart(7)} B`);
  } catch (e) {
    console.error(`✗ ${p.id} — ${e.message}`);
  }
}

await writeFile(
  MANIFIESTO,
  JSON.stringify({ generatedAt: new Date().toISOString(), tool: 'api/tools/sync-media.mjs', paginas: resultados }, null, 2),
  'utf8'
);
console.log(`\n${Object.keys(resultados).length}/${PAGINAS.length} páginas · ${cambios} con cambios`);
