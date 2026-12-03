#!/usr/bin/env node
/**
 * party:sync — Descarga de Wikipedia (EN) las páginas con información de
 * *Uma Musume Pretty Derby — Party Dash* y las guarda ancladas a un `revid`
 * en data/party-dash/raw/.
 *
 *   node api/tools/sync-partydash.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SALIDA = path.join(ROOT, 'data', 'party-dash', 'raw');

const PAGINAS = [
  { id: 'wikipedia-main', lang: 'en', title: 'Umamusume: Pretty Derby' },
  { id: 'wikipedia-characters', lang: 'en', title: 'List of Umamusume: Pretty Derby characters' }
];

const wikitexto = async (lang, title) => {
  const u =
    `https://${lang}.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content|ids` +
    `&rvslots=main&format=json&titles=${encodeURIComponent(title)}`;
  const r = await fetch(u, { headers: { 'user-agent': 'uma-musume-api/0.1 (+party sync)' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json();
  const p = Object.values(j.query.pages)[0];
  if (p.missing) throw new Error('la página no existe');
  return { revid: p.revisions[0].revid, text: p.revisions[0].slots.main['*'] };
};

await mkdir(SALIDA, { recursive: true });
const manifiesto = { generatedAt: new Date().toISOString(), tool: 'api/tools/sync-partydash.mjs', paginas: {} };

for (const p of PAGINAS) {
  try {
    const { revid, text } = await wikitexto(p.lang, p.title);
    const datos = {
      id: p.id,
      lang: p.lang,
      title: p.title,
      revid,
      fetchedAt: new Date().toISOString(),
      url: `https://${p.lang}.wikipedia.org/wiki/${encodeURIComponent(p.title)}`,
      oldidUrl: `https://${p.lang}.wikipedia.org/w/index.php?oldid=${revid}`,
      wikitext: text
    };
    await writeFile(path.join(SALIDA, `${p.id}.json`), JSON.stringify(datos, null, 2), 'utf8');
    manifiesto.paginas[p.id] = { ...datos, wikitext: undefined, bytes: Buffer.byteLength(text) };
    console.log(`✓ ${p.id.padEnd(22)} revid ${revid} · ${String(manifiesto.paginas[p.id].bytes).padStart(7)} B`);
  } catch (e) {
    console.error(`✗ ${p.id} — ${e.message}`);
  }
}

await writeFile(path.join(SALIDA, 'manifest.json'), JSON.stringify(manifiesto, null, 2), 'utf8');
console.log(`\n${Object.keys(manifiesto.paginas).length}/${PAGINAS.length} páginas → data/party-dash/raw/`);
