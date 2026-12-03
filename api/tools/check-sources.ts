/**
 * data:check — Compara lo anclado en data/sources.json con el estado real del
 * repositorio fuente: ¿hay datos nuevos del juego que aún no hemos incorporado?
 *
 * Es la alarma de "exactitud": si el juego publica datos nuevos, este comando
 * lo detecta y te dice exactamente qué archivos cambiaron (por md5 declarado).
 *
 * Uso: npm run data:check
 */
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const registry = JSON.parse(await readFile(path.join(ROOT, 'data', 'sources.json'), 'utf8'));
const md5 = (buf: Buffer) => createHash('md5').update(buf).digest('hex');
const api = (repo: string) => repo.replace('github.com', 'api.github.com/repos');
const raw = (repo: string) => repo.replace('github.com', 'raw.githubusercontent.com');
const gh = (u: string) => fetch(u, { headers: { 'User-Agent': 'uma-musume-api/0.1', Accept: 'application/vnd.github+json' } });

for (const source of registry.sources) {
  if (source.kind !== 'raw-json') continue;

  console.log(`\n${source.id} — ${source.title}`);
  console.log(`  anclado:   ${source.pinnedSha} (${source.pinnedAt})`);

  const head = await gh(`${api(source.repo)}/commits?per_page=1`).then((r) => r.json()).catch(() => null);
  const headSha = Array.isArray(head) ? head[0]?.sha : null;
  const headDate = Array.isArray(head) ? head[0]?.commit?.author?.date : null;
  if (headSha) console.log(`  upstream:  ${headSha} (${headDate})`);

interface VersionDoc {
  version?: string;
  label?: string;
  files?: Record<string, string>;
}

  const localPath = path.join(ROOT, 'data', 'raw', source.id, 'data_version.json');
  const local = JSON.parse(await readFile(localPath, 'utf8')) as VersionDoc;
  const remoteRes = await gh(`${raw(source.repo)}/HEAD/src/data/data_version.json`);
  const remote = remoteRes.ok ? ((await remoteRes.json()) as VersionDoc) : null;

  if (!remote) {
    console.warn('  ⚠ no se pudo consultar la versión remota (¿sin red?).');
    continue;
  }

  if (local.version === remote.version) {
    console.log(`  ✓ sincronizado: versión de datos ${local.version} (${remote.label})`);
  } else {
    console.log(`  ↑ HAY DATOS NUEVOS en la fuente`);
    console.log(`      local:   ${local.version} — ${local.label}`);
    console.log(`      remoto:  ${remote.version} — ${remote.label}`);

    const changed = Object.keys(remote.files ?? {}).filter((f) => local.files?.[f] !== remote.files?.[f]);
    if (changed.length) {
      console.log(`      archivos que cambiaron (${changed.length}): ${changed.join(', ')}`);
      console.log(`      → actualiza 'pinnedSha' en data/sources.json y ejecuta: npm run data:sync && npm run data:build && npm run data:verify`);
    }
  }

  // Comprobación dura: el md5 real de lo que tenemos en disco.
  for (const [file, declared] of Object.entries<string>(local.files ?? {})) {
    const actual = md5(await readFile(path.join(ROOT, 'data', 'raw', source.id, file)));
    if (actual !== declared) console.error(`  ✗ ${file}: md5 difiere del declarado por la fuente (corrupto o editado a mano)`);
  }
}
