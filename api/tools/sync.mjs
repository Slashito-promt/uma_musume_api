#!/usr/bin/env node
/**
 * data:sync — Descarga cada archivo del registro de fuentes (data/sources.json)
 * anclado a un commit SHA, guarda el crudo en data/raw/<sourceId>/ y escribe
 * data/raw/manifest.json con sha256, bytes, fecha y URL exacta.
 *
 * Uso:
 *   node tools/sync.mjs            # descarga todo, reescribe solo si cambió
 *   node tools/sync.mjs --force    # fuerza reescritura
 *   node tools/sync.mjs --id steve1316
 */
import { createHash } from 'node:crypto';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const RAW = path.join(ROOT, 'data', 'raw');
const MANIFEST = path.join(RAW, 'manifest.json');
const args = new Set(process.argv.slice(2));
const force = args.has('--force');
const onlyId = [...args].find((a) => a.startsWith('--id='))?.split('=')[1];

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

const registry = JSON.parse(await readFile(path.join(ROOT, 'data', 'sources.json'), 'utf8'));
const previous = await readFile(MANIFEST, 'utf8').then(JSON.parse).catch(() => ({}));
const prevByKey = new Map(Object.values(previous.files ?? {}).map((f) => [f.key, f]));

await mkdir(RAW, { recursive: true });

const results = [];
for (const source of registry.sources) {
  if (source.kind !== 'raw-json') continue;
  if (onlyId && source.id !== onlyId) continue;

  for (const entry of source.files) {
    const url = `${source.repo.replace('github.com', 'raw.githubusercontent.com')}/${source.pinnedSha}/${source.files_base ?? 'src/data'}/${entry.file}`;
    const key = `${source.id}/${entry.file}`;
    const dir = path.join(RAW, source.id);
    await mkdir(dir, { recursive: true });
    const dest = path.join(dir, entry.file);

    const t0 = Date.now();
    const res = await fetch(url, { headers: { 'User-Agent': 'uma-musume-api/0.1 (+data sync)' } });
    if (!res.ok) {
      results.push({ key, status: 'ERROR', http: res.status, url });
      console.error(`✗ ${key} — HTTP ${res.status}`);
      continue;
    }
    const text = await res.text();
    const bytes = Buffer.byteLength(text);
    const hash = sha256(Buffer.from(text));
    const before = prevByKey.get(key);

    let status = 'OK';
    if (before && before.sha256 !== hash) status = 'CHANGED';
    if (!before) status = 'NEW';
    if (force || before?.sha256 !== hash) {
      await writeFile(dest, text, 'utf8');
    }

    // Sanidad: el JSON debe parsear antes de considerarlo dato válido.
    let parsed = null;
    let parseError = null;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      parseError = e.message;
      status = 'INVALID_JSON';
    }

    results.push({
      key,
      status,
      http: res.status,
      url,
      bytes,
      sha256: hash,
      fetchedAt: new Date().toISOString(),
      ms: Date.now() - t0,
      provides: entry.provides,
      note: entry.note,
      sourceId: source.id,
      pinnedSha: source.pinnedSha,
      language: source.language,
      confidence: source.confidence,
      parseError,
      recordCount: parsed && typeof parsed === 'object' ? Object.keys(parsed).length : null,
      topLevelKeys: parsed && typeof parsed === 'object' ? Object.keys(parsed).slice(0, 3) : null
    });

    console.log(
      `${status === 'INVALID_JSON' ? '✗' : status === 'OK' ? '·' : '✓'} ${key.padEnd(42)} ${String(bytes).padStart(8)}B  ${String(results.at(-1).recordCount ?? '?').padStart(5)} regs  ${status}`
    );
  }
}

const manifest = {
  generatedAt: new Date().toISOString(),
  tool: 'tools/sync.mjs',
  files: Object.fromEntries(results.filter((r) => !r.parseError).map((r) => [r.key, r])),
  errors: results.filter((r) => r.parseError || r.status === 'ERROR')
};
await writeFile(MANIFEST, JSON.stringify(manifest, null, 2), 'utf8');

const bad = results.filter((r) => r.status === 'ERROR' || r.status === 'INVALID_JSON');
console.log(`\n${results.length - bad.length}/${results.length} archivos sincronizados → data/raw/manifest.json`);
if (bad.length) {
  console.error(`\n${bad.length} archivo(s) con problemas:`);
  bad.forEach((b) => console.error(`  - ${b.key}: ${b.parseError ?? 'HTTP ' + b.http}`));
  process.exitCode = 1;
}
