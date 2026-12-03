#!/usr/bin/env node
/**
 * data:sync-horses — Descarga la ficha del caballo REAL en que se basa cada
 * personaje, desde Wikipedia en inglés (Infobox racehorse) y en japonés (競走馬).
 *
 * Exactitud:
 *   · Cada artículo se ANCLA a una revisión (`revid`). Mientras no pases
 *     `--update`, aunque el artículo cambie sigues sirviendo la revisión fijada.
 *   · Se guarda el wikitexto crudo para poder reauditar el parseo.
 *   · El artículo japonés se resuelve por `langlinks` desde el inglés: nunca se adivina el título.
 *
 * Uso:
 *   node tools/sync-horses.mjs
 *   node tools/sync-horses.mjs --update
 *   node tools/sync-horses.mjs --only "Gold Ship,Oguri Cap"
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DIST = path.join(ROOT, 'data', 'dist');
const UA = 'uma-musume-api/0.1 (+real-horse sync)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Reintenta con espera exponencial ante 429/5xx (Wikipedia limita por ráfaga). */
async function api(lang, params, attempt = 0) {
  const url = `https://${lang}.wikipedia.org/w/api.php?format=json&formatversion=2&origin=*&${new URLSearchParams(params)}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (res.ok) return res.json();
  if ((res.status === 429 || res.status >= 500) && attempt < 5) {
    const retryAfter = Number(res.headers.get('retry-after') ?? 0);
    const espera = retryAfter > 0 ? retryAfter * 1000 : Math.min(3000 * 2 ** attempt, 30000);
    console.warn(`  … HTTP ${res.status} en ${lang}.wikipedia.org, reintentando en ${Math.round(espera / 1000)}s`);
    await sleep(espera);
    return api(lang, params, attempt + 1);
  }
  throw new Error(`HTTP ${res.status} en ${lang}.wikipedia.org`);
}

const argv = process.argv.slice(2);
const update = argv.includes('--update');
const onlyArg = argv.find((a) => a.startsWith('--only='))?.slice('--only='.length);

const sha256 = (s) => createHash('sha256').update(Buffer.from(s)).digest('hex');
/** Comparación ligera que NO destruye caracteres japoneses (a diferencia de slug). */
const fold = (s) => String(s).normalize('NFKC').trim().toLowerCase();
const slug = (s) =>
  String(s).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const readJson = async (p, fallback = null) => {
  try {
    return JSON.parse(await readFile(p, 'utf8'));
  } catch {
    return fallback;
  }
};

/* --------------------------- Limpieza de wikitexto -------------------------- */

/** Divide por `sep` sólo al nivel superior (ignora {{ }} y [[ ]]). */
function topLevelSplit(s, sep) {
  const out = [];
  let buf = '';
  let curly = 0;
  let square = 0;
  for (const c of s) {
    if (c === '{') curly++;
    else if (c === '}') curly--;
    else if (c === '[') square++;
    else if (c === ']') square--;
    if (c === sep && curly === 0 && square === 0) {
      out.push(buf);
      buf = '';
    } else buf += c;
  }
  out.push(buf);
  return out;
}

/** Extrae el bloque completo y balanceado {{Plantilla … }}. */
function extractTemplate(wikitext, names) {
  for (const name of names) {
    const start = wikitext.toLowerCase().indexOf(`{{${name.toLowerCase()}`);
    if (start < 0) continue;
    let depth = 0;
    for (let i = start; i < wikitext.length - 1; i++) {
      if (wikitext.startsWith('{{', i)) {
        depth++;
        i++;
      } else if (wikitext.startsWith('}}', i)) {
        depth--;
        i++;
        if (depth === 0) return wikitext.slice(start, i + 1);
      }
    }
  }
  return null;
}

const numbersIn = (s) => s.replace(/[a-zA-Z]+\s*=\s*[^|}]*/g, '').match(/\d{4}|\d{1,2}/g) ?? [];
const iso = (nums) =>
  nums.length >= 3 ? `${nums[0]}-${String(nums[1]).padStart(2, '0')}-${String(nums[2]).padStart(2, '0')}` : (nums[0] ?? '');

function expandTemplates(s) {
  let t = s;
  t = t.replace(/\{\{\s*abbreviation\s*\|\s*([^|}]+)\|[^}]*\}\}/gi, '$1');
  t = t.replace(/\{\{\s*currency\s*\|\s*([\d,]+)\s*\|\s*([a-z]{3})\s*\}\}/gi, (_, n, c) => `${n.replace(/,/g, '')} ${c.toUpperCase()}`);
  t = t.replace(/\{\{\s*ubl\s*\|([^}]*)\}\}/gi, (_, inner) =>
    topLevelSplit(inner, '|').map((x) => x.trim()).filter(Boolean).join(', ')
  );
  t = t.replace(/\{\{\s*(?:birth date and age|birth date|birth-date|death date and age|death date)\s*\|([^}]*)\}\}/gi, (_, inner) =>
    iso(numbersIn(inner))
  );
  t = t.replace(/\{\{\s*死亡年月日と没馬齢\s*\|([^}]*)\}\}/g, (_, inner) => iso(numbersIn(inner).slice(-3)));
  t = t.replace(/\{\{\s*(?:nowrap|small|flagicon|flag|sortname|lang)\s*\|?[^}]*\}\}/gi, '');
  return t;
}

function cleanWiki(value) {
  let s = String(value ?? '');
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<ref[^>]*\/>/gi, '');
  s = s.replace(/<ref[\s\S]*?<\/ref>/gi, '');
  s = expandTemplates(s);
  s = s.replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1');
  s = s.replace(/\[\[([^\]]*)\]\]/g, '$1');
  s = s.replace(/\[https?:\/\/\S+\s+([^\]]*)\]/g, '$1');
  s = s.replace(/<br\s*\/?>/gi, ' · ');
  s = s.replace(/'''?/g, '');
  s = s.replace(/<[^>]+>/g, '');
  s = s.replace(/\{\{[^{}]*\}\}/g, '');
  s = s.replace(/(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日/g, (_, y, m, d) => `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`);
  s = s.replace(/[ \t]+/g, ' ');
  return s.replace(/\s*·\s*$/, '').trim();
}

function parseInfobox(wikitext, templateNames) {
  const block = extractTemplate(wikitext, templateNames);
  if (!block) return null;
  const parts = topLevelSplit(block.slice(2, -2), '|');
  const params = new Map();
  for (const part of parts.slice(1)) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    params.set(part.slice(0, eq).trim().toLowerCase(), part.slice(eq + 1).trim());
  }
  return { template: (parts[0] ?? '').trim(), params };
}

/* -------------------------------- Mapas ------------------------------------ */

const EN_MAP = {
  horsename: 'name',
  sire: 'sire',
  grandsire: 'grandsire',
  dam: 'dam',
  damsire: 'damsire',
  sex: 'sex',
  foaled: 'foaled',
  country: 'country',
  colour: 'colour',
  breeder: 'breeder',
  owner: 'owner',
  trainer: 'trainer',
  jockey: 'jockey',
  record: 'record',
  earnings: 'earnings',
  race: 'majorWinsRaw',
  awards: 'awards',
  honours: 'honours'
};

const JA_MAP = {
  名: 'nameJa',
  英: 'nameEn',
  性: 'sexJa',
  色: 'colourJa',
  種: 'breedJa',
  生: 'foaledJa',
  死: 'diedJa',
  父: 'sireJa',
  母: 'damJa',
  母父: 'damsireJa',
  産: 'breederJa',
  国: 'countryJa',
  馬主: 'ownerJa',
  調教師: 'trainerJa',
  騎手: 'jockeyJa',
  成績: 'recordJa',
  賞金: 'earningsJa',
  主な勝ち鞍: 'majorWinsJa'
};

const pick = (params, map) => {
  const out = {};
  for (const [key, target] of Object.entries(map)) {
    const raw = params.get(key.toLowerCase());
    if (raw == null) continue;
    const value = cleanWiki(raw);
    if (value) out[target] = value;
  }
  return out;
};

/* ------------------------------ Sincronización ------------------------------ */

const umamusume = (await readJson(path.join(DIST, 'umamusume.json'), { data: [] })).data;
const aliases = await readJson(path.join(ROOT, 'data', 'manual', 'character_aliases.json'), {});

let characters = umamusume.map((u) => ({ key: slug(u.name), name: u.name }));
if (onlyArg) {
  const wanted = onlyArg.split(',').map((s) => s.trim().toLowerCase());
  characters = characters.filter((c) => wanted.includes(c.name.toLowerCase()));
}
if (!characters.length) {
  console.error('No hay personajes. Ejecuta antes: npm run data:build');
  process.exit(1);
}

const summary = { wikipediaEn: {}, wikipediaJa: {} };
const problems = [];

async function syncLanguage({ id, lang, templates, map, resolveTitle }) {
  const dir = path.join(ROOT, 'data', 'raw', id);
  await mkdir(dir, { recursive: true });
  const manifestPath = path.join(dir, 'manifest.json');
  const manifest = await readJson(manifestPath, { generatedAt: null, files: {} });
  const files = { ...(manifest.files ?? {}) };

  // 1) resolución de títulos
  const requests = [];
  for (const c of characters) {
    const title = await resolveTitle(c);
    if (!title) continue;
    requests.push({ ...c, title });
  }

  // 2) revisiones actuales (barato) para respetar el anclaje
  const revs = new Map();
  for (let i = 0; i < requests.length; i += 20) {
    const batch = requests.slice(i, i + 20);
    for (const attempt of [0, 1]) {
      const titles = batch.map((r) => (attempt === 0 ? r.title : `${r.title} (horse)`)).join('|');
      const data = await api(lang, {
        action: 'query',
        prop: 'revisions|langlinks',
        rvprop: 'ids|timestamp',
        lllang: 'ja',
        redirects: '1',
        titles
      });
      // Emparejar por título normalizado sin destruir japonés, y por nombre del personaje.
      const porTitulo = new Map(batch.map((r) => [fold(r.title), r.key]));
      const porNombre = new Map(batch.map((r) => [fold(r.name), r.key]));
      for (const page of data.query?.pages ?? []) {
        if (page.missing) continue;
        const foldTitle = fold(page.title);
        const key =
          porTitulo.get(foldTitle) ??
          porNombre.get(foldTitle) ??
          porTitulo.get(fold(`${page.title} (horse)`).replace(' (horse)', '')) ??
          porNombre.get(fold(page.title).replace(/\(horse\)\s*$/, '').trim());
        if (key) revs.set(key, { title: page.title, revid: page.revisions?.[0]?.revid, timestamp: page.revisions?.[0]?.timestamp });
      }
      await sleep(200);
      // Si todos quedaron resueltos, no hace falta el reintento.
      if ([...revs.keys()].length >= batch.length) break;
    }
  }

  const todo = [];
  for (const r of requests) {
    const info = revs.get(r.key);
    if (!info) {
      problems.push(`${id}/${r.key}: sin artículo para «${r.name}»`);
      console.warn(`✗ ${id}/${r.key} — sin artículo para «${r.name}»`);
      continue;
    }
    const prev = files[r.key];
    if (prev && prev.revid !== info.revid && !update) {
      console.warn(`· ${id}/${r.key} — artículo modificado (fijado ${prev.revid}, disponible ${info.revid}); usa --update`);
      continue;
    }
    todo.push({ ...r, info });
  }

  // 3) descargar contenido + ficha + extracto
  for (let i = 0; i < todo.length; i += 10) {
    const batch = todo.slice(i, i + 10);
    const data = await api(lang, {
      action: 'query',
      prop: 'revisions|langlinks|extracts',
      rvprop: 'ids|timestamp|content',
      rvslots: 'main',
      lllang: 'ja',
      exintro: '1',
      explaintext: '1',
      exlimit: '20',
      redirects: '1',
      titles: batch.map((r) => r.info.title).join('|')
    });
    for (const page of data.query?.pages ?? []) {
      if (page.missing) continue;
      const req = batch.find((r) => r.info.title === page.title);
      if (!req) continue;
      // A veces el nombre coincide con otro artículo (por ejemplo «Vodka» es la bebida).
      // Si la ficha no aparece, se reintenta con el desambiguador «(horse)».
      let wikitext = page.revisions?.[0]?.slots?.main?.content ?? '';
      let revid = page.revisions?.[0]?.revid;
      let parsed = parseInfobox(wikitext, templates);
      let fields = parsed ? pick(parsed.params, map) : {};
      let intro = typeof page.extract === 'string' ? page.extract.replace(/\s+/g, ' ').trim() : null;
      let titleFinal = page.title;
      let jaTitleFinal = (page.langlinks ?? []).find((l) => l.lang === 'ja')?.title ?? null;

      if (!parsed) {
        await sleep(150);
        const alt = await api(lang, {
          action: 'query',
          prop: 'revisions|langlinks|extracts',
          rvprop: 'ids|timestamp|content',
          rvslots: 'main',
          lllang: 'ja',
          exintro: '1',
          explaintext: '1',
          exlimit: '20',
          redirects: '1',
          titles: `${page.title} (horse)`
        });
        const altPage = (alt.query?.pages ?? []).find((p) => !p.missing);
        if (altPage) {
          const altText = altPage.revisions?.[0]?.slots?.main?.content ?? '';
          const altParsed = parseInfobox(altText, templates);
          if (altParsed) {
            wikitext = altText;
            revid = altPage.revisions?.[0]?.revid;
            parsed = altParsed;
            fields = pick(altParsed.params, map);
            intro = typeof altPage.extract === 'string' ? altPage.extract.replace(/\s+/g, ' ').trim() : null;
            titleFinal = altPage.title;
            jaTitleFinal = (altPage.langlinks ?? []).find((l) => l.lang === 'ja')?.title ?? jaTitleFinal;
            console.log(`  · ${req.key}: corregido a «${titleFinal}»`);
          }
        }
      }

      await writeFile(path.join(dir, `${req.key}.wikitext`), wikitext, 'utf8');
      const record = {
        key: req.key,
        characterName: req.name,
        title: titleFinal,
        revid,
        timestamp: page.revisions?.[0]?.timestamp ?? null,
        url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(titleFinal.replace(/ /g, '_'))}`,
        oldidUrl: `https://${lang}.wikipedia.org/w/index.php?oldid=${revid}`,
        template: parsed?.template ?? null,
        jaTitle: jaTitleFinal,
        fields,
        summary: intro
      };
      const json = JSON.stringify(record, null, 2);
      await writeFile(path.join(dir, `${req.key}.json`), json, 'utf8');

      files[req.key] = {
        key: req.key,
        characterName: req.name,
        title: titleFinal,
        jaTitle: record.jaTitle,
        revid,
        timestamp: record.timestamp,
        url: record.url,
        oldidUrl: record.oldidUrl,
        template: record.template,
        sha256: sha256(json),
        bytes: Buffer.byteLength(json),
        hasInfobox: Boolean(parsed),
        fieldCount: Object.keys(fields).length,
        fetchedAt: new Date().toISOString()
      };
      summary[id] ??= {};
      summary[id][req.key] = files[req.key].hasInfobox ? 'ok' : 'sin-ficha';
      console.log(
        `✓ ${id}/${req.key.padEnd(22)} rev=${revid} ${Object.keys(fields).length} campos${parsed ? '' : '  ¡sin ficha!'}`
      );
    }
    await sleep(150);
  }

  await writeFile(
    manifestPath,
    JSON.stringify({ generatedAt: new Date().toISOString(), sourceId: id, language: lang, count: Object.keys(files).length, files }, null, 2),
    'utf8'
  );
  return files;
}

// Inglés: el nombre del personaje es el título.
const enFiles = await syncLanguage({
  id: 'wikipedia-en',
  lang: 'en',
  templates: ['Infobox racehorse'],
  map: EN_MAP,
  resolveTitle: (c) => c.name
});

// Japonés: título resuelto por langlink del artículo inglés; si no hay, alias manual.
const jaFiles = await syncLanguage({
  id: 'wikipedia-ja',
  lang: 'ja',
  templates: ['競走馬', 'Infobox 競走馬'],
  map: JA_MAP,
  resolveTitle: (c) => enFiles[c.key]?.jaTitle ?? aliases[c.name]?.[0] ?? null
});

const ok = Object.values(summary['wikipedia-en'] ?? {}).filter((s) => s === 'ok').length;
const okJa = Object.values(summary['wikipedia-ja'] ?? {}).filter((s) => s === 'ok').length;
console.log(`\nInglés: ${ok}/${Object.keys(summary['wikipedia-en'] ?? {}).length} con ficha · Japonés: ${okJa}/${Object.keys(summary['wikipedia-ja'] ?? {}).length}`);
console.log(`Manifest: data/raw/wikipedia-en/manifest.json · data/raw/wikipedia-ja/manifest.json`);
if (problems.length) console.warn(`\n${problems.length} personaje(s) sin artículo resuelto.`);
