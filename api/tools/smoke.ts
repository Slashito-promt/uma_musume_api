/**
 * smoke — Batería de comprobaciones contra la API en marcha.
 * Verifica que cada endpoint responda 200, que el envelope tenga la forma
 * documentada y que la búsqueda encuentre lo que se espera.
 *
 * Uso:
 *   npm start            (en otra terminal)
 *   npm run smoke
 *   BASE=http://localhost:4000 npm run smoke
 */
const BASE = process.env.BASE ?? 'http://localhost:3000';

type Body = unknown;
type Note = (res: Response, body: Body) => string;
interface Expectation {
  test: (res: Response, body: Body) => string | null;
  note?: Note;
}

let pass = 0;
let fail = 0;

const check = async (label: string, urlPath: string, exp: Expectation, init?: RequestInit): Promise<void> => {
  const t0 = Date.now();
  try {
    const res = await fetch(`${BASE}${urlPath}`, init);
    const body = (await res.json().catch(() => null)) as Body;
    const ms = Date.now() - t0;
    const problem = exp.test(res, body);
    if (problem) {
      fail++;
      console.error(`✗ ${label.padEnd(46)} HTTP ${res.status} — ${problem}`);
    } else {
      pass++;
      const note = exp.note ? exp.note(res, body) : '';
      console.log(`✓ ${label.padEnd(46)} HTTP ${res.status} ${String(ms).padStart(4)}ms${note ? ' · ' + note : ''}`);
    }
  } catch (e) {
    fail++;
    console.error(`✗ ${label.padEnd(46)} ${e instanceof Error ? e.message : String(e)}`);
  }
};

const asTotal = (b: Body): { total: number; data: Array<Record<string, unknown>> } => b as { total: number; data: Array<Record<string, unknown>> };

const ok = (label: string, urlPath: string, note: Note = () => ''): Promise<void> =>
  check(label, urlPath, { test: (r) => (r.ok ? null : 'respuesta no OK'), note });

const envelope = (label: string, urlPath: string, note: Note): Promise<void> =>
  check(label, urlPath, {
    test: (r, b) => (r.ok && typeof asTotal(b)?.total === 'number' && Array.isArray(asTotal(b)?.data) ? null : 'envelope {total,data} ausente'),
    note
  });

const detail = (label: string, urlPath: string, field: string, note: Note): Promise<void> =>
  check(label, urlPath, {
    test: (r, b) => (r.ok && (b as Record<string, unknown>)?.[field] ? null : `falta campo «${field}»`),
    note
  });

console.log(`\nSmoke test contra ${BASE}\n`);

await ok('GET /', '/');
await ok('GET /health', '/health', (r, b) => JSON.stringify((b as Record<string, unknown>).counts));
await ok('GET /openapi.json', '/openapi.json', (r, b) => `${Object.keys((b as { paths?: Record<string, unknown> }).paths ?? {}).length} rutas`);
await ok('GET /docs (Swagger UI)', '/docs/');

await envelope('GET /v1/umamusume', '/v1/umamusume?limit=3', (r, b) => `total=${asTotal(b).total} ej. ${asTotal(b).data[0]?.name}`);
await detail('GET /v1/umamusume/special-week', '/v1/umamusume/special-week', 'name', (r, b) => `${(b as { variantCount: number }).variantCount} variantes`);
await detail('GET /v1/umamusume/100101 (por id de carta)', '/v1/umamusume/100101', 'name', (r, b) => String((b as { name: string }).name));
await envelope('GET /v1/umamusume?surface=turf&minAptitude=A', '/v1/umamusume?surface=turf&minAptitude=A&limit=3', (r, b) => `total=${asTotal(b).total}`);
await envelope('GET /v1/support-cards?rarity=SSR', '/v1/support-cards?rarity=SSR&type=Speed&limit=3', (r, b) => `total=${asTotal(b).total}`);
await detail('GET /v1/support-cards/10001', '/v1/support-cards/10001', 'name', (r, b) => `${(b as { events: unknown[] }).events.length} eventos`);
await envelope('GET /v1/skills?inherited=true', '/v1/skills?inherited=true&costMax=200&limit=3', (r, b) => `total=${asTotal(b).total}`);
await detail('GET /v1/skills/100381', '/v1/skills/100381', 'name', (r, b) => `${(b as { cost: number }).cost} SP`);
await envelope('GET /v1/races?grade=G1&terrain=Turf', '/v1/races?grade=G1&terrain=Turf&limit=3', (r, b) => `total=${asTotal(b).total}`);
await envelope('GET /v1/epithets?character=Agnes Digital', '/v1/epithets?character=Agnes%20Digital&limit=3', (r, b) => `total=${asTotal(b).total}`);
await envelope('GET /v1/scenarios', '/v1/scenarios', (r, b) => `total=${asTotal(b).total}`);
await ok('GET /v1/sources', '/v1/sources', (r, b) => `${Object.keys((b as { downloadedFiles?: Record<string, unknown> }).downloadedFiles ?? {}).length} archivos auditados`);
await envelope('GET /v1/characters?server=jp-only', '/v1/characters?server=jp-only&limit=3', (r, b) => `solo JP=${asTotal(b).total}`);
await detail('GET /v1/characters/special-week', '/v1/characters/special-week', 'name', (r, b) => `${(b as { versions: string[] }).versions.join('+')}`);
await envelope('GET /v1/media/anime?characterId=special-week', '/v1/media/anime?characterId=special-week', (r, b) => `${asTotal(b).total} apariciones`);
await detail('GET /v1/media/characters/special-week', '/v1/media/characters/special-week', 'name', (r, b) => `fuente ${String((b as { sourceRevision: string }).sourceRevision)}`);
await envelope('GET /v1/media/manga', '/v1/media/manga', (r, b) => `${asTotal(b).total} publicaciones, principal «${asTotal(b).data.find((x: any) => x.role === 'principal')?.title ?? '—'}»`);
await check('GET /v1/party-dash', '/v1/party-dash', {
  test: (r, b) => (r.ok && !!(b as { juego?: unknown }).juego ? null : 'sin ficha de Party Dash'),
  note: (r, b) => `${(b as { totalPersonajes: number }).totalPersonajes} apariciones confirmadas`
});

// --- Página web (visualización) ---
const esHtml = (r: Response) => ((r.headers.get('content-type') ?? '').includes('text/html') ? null : 'no devuelve HTML');
await check('GET / (Accept: text/html → página)', '/', { test: esHtml, note: (r) => r.headers.get('content-type') ?? '' }, { headers: { accept: 'text/html' } });
await check('GET / (Accept: */* → JSON)', '/', {
  test: (r, b) => (r.ok && !!(b as Record<string, unknown>)?.entities ? null : 'esperaba el índice JSON'),
  note: () => 'índice JSON'
}, { headers: { accept: '*/*' } });
await check('GET /ui', '/ui', { test: esHtml, note: (r) => r.headers.get('content-type') ?? '' });
for (const page of [
  ['/personajes/', 'Catálogo de personajes'],
  ['/personajes/special-week/', 'Detalle dinámico de personaje'],
  ['/versiones/', 'Comparación de servidores'],
  ['/anime/', 'Archivo audiovisual'],
  ['/manga/', 'Mangas y cómics'],
  ['/party-dash/', 'Apartado Party Dash'],
  ['/fuentes/', 'Fuentes y procedencia']
] as const) {
  await check(`GET ${page[0]} (${page[1]})`, page[0], { test: esHtml, note: (r) => r.headers.get('content-type') ?? '' }, {
    headers: { accept: 'text/html' }
  });
}
await check('GET /logo.png', '/logo.png', {
  test: (r) => (r.ok && (r.headers.get('content-type') ?? '').includes('image/png') ? null : 'no devuelve PNG'),
  note: () => 'image/png'
});
await check('GET /manga/cinderella-gray.jpg', '/manga/cinderella-gray.jpg', {
  test: (r) => (r.ok && (r.headers.get('content-type') ?? '').includes('image/jpeg') ? null : 'no devuelve la portada'),
  note: () => 'image/jpeg'
});
await check('GET /manga/../package.json (fuera de la lista blanca)', '/manga/%2e%2e%2fpackage.json', {
  test: (r) => (r.status === 404 ? null : 'debería rechazar rutas relativas'),
  note: () => 'bloqueado'
});
await check('GET /favicon.svg', '/favicon.svg', {
  test: (r) => (r.ok && (r.headers.get('content-type') ?? '').includes('image/svg+xml') ? null : 'no devuelve SVG'),
  note: () => 'image/svg+xml'
});
await check('GET /umas/manifest.json', '/umas/manifest.json', {
  test: (r, b) => (r.ok && (b as { imagenes?: Record<string, unknown> })?.imagenes ? null : 'sin manifiesto de ilustraciones'),
  note: (r, b) => `${Object.keys((b as { imagenes: Record<string, unknown> })?.imagenes ?? {}).length} ilustraciones`
});
await check('GET /umas/gold-ship.png', '/umas/gold-ship.png', {
  test: (r) => (r.ok && (r.headers.get('content-type') ?? '').includes('image/png') ? null : 'no devuelve la ilustración'),
  note: () => 'image/png'
});
await check('GET /umas/shinko-windy.webp', '/umas/shinko-windy.webp', {
  test: (r) => (r.ok && (r.headers.get('content-type') ?? '').includes('image/webp') ? null : 'no devuelve WebP'),
  note: () => 'image/webp'
});
await check('GET /umas/../package.json (fuera de la lista blanca)', '/umas/%2e%2e%2fpackage.json', {
  test: (r) => (r.status === 404 ? null : 'debería rechazar rutas relativas'),
  note: () => 'bloqueado'
});

const top = (b: Body) => (b as { data: Array<{ name: string; score: number }> }).data[0];
await check('GET /v1/search?q=special week', '/v1/search?q=special%20week&limit=3', {
  test: (r, b) => (r.ok && top(b)?.name === 'Special Week' ? null : `esperaba 'Special Week', llegó '${top(b)?.name}'`),
  note: (r, b) => `${(b as { total: number }).total} resultados, top=${JSON.stringify(top(b)?.name)} score=${top(b)?.score}`
});
await check('GET /v1/search?q=teio', '/v1/search?q=teio&limit=3', {
  test: (r, b) => (r.ok && (b as { data: unknown[] }).data.length ? null : 'sin resultados'),
  note: (r, b) => (b as { data: Array<{ name: string }> }).data.map((d) => d.name).join(' | ')
});
await check('GET /v1/search?q=uphill', '/v1/search?q=uphill&entities=skill&limit=3', {
  test: (r, b) => (r.ok && (b as { data: unknown[] }).data.length ? null : 'sin resultados en habilidades'),
  note: (r, b) => (b as { data: Array<{ name: string }> }).data.map((d) => d.name).join(' | ')
});

// 404 útil: debe sugerir alternativas en vez de fallar sin más.
await check('GET /v1/umamusume/toka teio (404 con sugerencias)', '/v1/umamusume/toka%20teio', {
  test: (r, b) => {
    const suggestions = (b as { suggestions?: Array<{ name: string }> }).suggestions;
    return r.status === 404 && suggestions?.some((s) => s.name === 'Tokai Teio') ? null : 'no sugiere «Tokai Teio»';
  },
  note: (r, b) => ((b as { suggestions: Array<{ name: string }> }).suggestions ?? []).map((s) => s.name).join(' | ')
});

// Validación: parámetro fuera de rango debe dar 400 con forma predecible.
await check('GET /v1/skills?limit=9999 (400)', '/v1/skills?limit=9999', {
  test: (r, b) => (r.status === 400 && Array.isArray((b as { validation?: unknown[] }).validation) ? null : 'esperaba 400 con detalle de validación'),
  note: () => 'validation'
});

console.log(`\n${pass} OK · ${fail} fallo(s)\n`);
process.exit(fail ? 1 : 0);
