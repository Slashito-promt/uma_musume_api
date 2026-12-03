import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { Type } from '@sinclair/typebox';
import type { FastifyInstance } from 'fastify';
import type { Store } from '../store.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

/**
 * `/health` y `/v1/sources` son la garantía de trazabilidad: cualquier consumidor
 * puede comprobar exactamente de qué commit y qué archivo salió cada dato.
 */
export default async function metaRoutes(app: FastifyInstance, store: Store): Promise<void> {
  app.get(
    '/health',
    {
      schema: {
        tags: ['Metadatos'],
        summary: 'Estado del servicio y volumen de datos cargados',
        response: {
          200: Type.Object({
            status: Type.String(),
            uptimeSeconds: Type.Number(),
            dataGeneratedAt: Type.String(),
            counts: Type.Record(Type.String(), Type.Integer()),
            gameDataVersion: Type.Unknown()
          })
        }
      }
    },
    async () => ({
      status: store.ready ? 'ok' : 'empty',
      uptimeSeconds: Math.round(process.uptime() * 100) / 100,
      dataGeneratedAt: store.generatedAt,
      counts: store.counts,
      gameDataVersion: (store.meta as { gameDataVersion?: unknown }).gameDataVersion ?? null
    })
  );

  app.get(
    '/v1/sources',
    {
      schema: {
        tags: ['Metadatos'],
        summary: 'Procedencia de los datos (auditoría)',
        description:
          'Devuelve el registro de fuentes anclado a commit, con URL exacta, tamaño y sha256 de cada archivo crudo descargado. Sirve para verificar que la API sirve exactamente los datos de la fuente citada.'
      }
    },
    async () => {
      const [registry, manifest] = await Promise.all([
        readFile(path.join(ROOT, 'data', 'sources.json'), 'utf8').then(JSON.parse),
        readFile(path.join(ROOT, 'data', 'raw', 'manifest.json'), 'utf8').then(JSON.parse).catch(() => null)
      ]);
      return {
        generatedAt: store.generatedAt,
        gameDataVersion: (store.meta as { gameDataVersion?: unknown }).gameDataVersion ?? null,
        entities: (store.meta as { entities?: unknown }).entities ?? [],
        sources: registry.sources,
        downloadedFiles: manifest?.files ?? null,
        downloadErrors: manifest?.errors ?? []
      };
    }
  );

  // Negociación de contenido: el navegador recibe la página web, curl/Postman el JSON.
  app.get(
    '/',
    {
      schema: {
        tags: ['Metadatos'],
        summary: 'Índice de la API',
        description:
          'Enlaces a documentación y recursos. Si la petición acepta `text/html` (un navegador), devuelve en su lugar la página web de consulta.'
      }
    },
    async (req, reply) => {
      const accept = String(req.headers.accept ?? '');
      if (store.page && accept.includes('text/html')) {
        reply.type('text/html; charset=utf-8');
        return store.page;
      }
      return {
        name: 'Uma Musume: Pretty Derby API',
        version: '0.1.0',
        docs: '/docs',
        ui: '/ui',
        spec: '/openapi.json',
        health: '/health',
        sources: '/v1/sources',
        search: { example: '/v1/search?q=tokai+teio' },
        entities: {
          '/v1/characters': store.counts.characters,
          '/v1/umamusume': store.counts.umamusume,
          '/v1/support-cards': store.counts.supportCard,
          '/v1/skills': store.counts.skill,
          '/v1/races': store.counts.race,
          '/v1/epithets': store.counts.epithet,
          '/v1/scenarios': store.counts.scenario
        }
      };
    }
  );

  // La misma página, siempre en HTML (útil para enlazar sin depender del Accept).
  app.get('/ui', { schema: { hide: true } }, async (_req, reply) => {
    if (!store.page) {
      reply.code(404);
      return { error: 'Not Found', message: 'No existe public/index.html.', statusCode: 404 };
    }
    reply.type('text/html; charset=utf-8');
    return store.page;
  });

  // Ilustraciones oficiales: procedencia de cada imagen (api/tools/sync-art.mjs).
  app.get('/umas/manifest.json', { schema: { hide: true } }, async () =>
    readFile(path.join(ROOT, 'api', 'public', 'umas', 'manifest.json'), 'utf8')
      .then(JSON.parse)
      .catch(() => ({ generatedAt: null, fuente: 'https://umamusume.jp/character/', imagenes: {}, sinImagen: [] }))
  );

  app.get('/umas/:file', { schema: { hide: true } }, async (req, reply) => {
    const { file } = req.params as { file: string };
    // Lista blanca estricta: sólo <slug>.png o <slug>.webp, nunca rutas relativas.
    const esWebp = file.endsWith('.webp');
    if (!/^[a-z0-9-]+\.(png|webp)$/.test(file)) {
      reply.code(404);
      return { error: 'Not Found', message: 'Nombre de imagen no válido.', statusCode: 404 };
    }
    try {
      const buf = await readFile(path.join(ROOT, 'api', 'public', 'umas', file));
      reply.type(esWebp ? 'image/webp' : 'image/png').header('cache-control', 'public, max-age=86400');
      return buf;
    } catch {
      reply.code(404);
      return { error: 'Not Found', message: `No existe ${file}.`, statusCode: 404 };
    }
  });

  // robots.txt: la página y los docs son indexables; no se rastrea el buscador interno
  // (genera respuestas infinitas y no aporta contenido).
  app.get('/robots.txt', { schema: { hide: true } }, async (_req, reply) => {
    reply.type('text/plain; charset=utf-8');
    return ['User-agent: *', 'Allow: /', 'Disallow: /v1/search', ''].join('\n');
  });

  app.get('/favicon.svg', { schema: { hide: true } }, async (_req, reply) => {
    try {
      const icon = await readFile(path.join(ROOT, 'api', 'public', 'site', 'favicon.svg'));
      reply.type('image/svg+xml').header('cache-control', 'public, max-age=86400');
      return icon;
    } catch {
      reply.code(404);
      return { error: 'Not Found', message: 'No existe el favicon del sitio publicado.', statusCode: 404 };
    }
  });

  // Logo oficial de Uma Musume: Pretty Derby (descargado de umamusume.jp).
  // Portadas de manga (solo de fichas oficiales declaradas en data/media/manga.json).
  app.get('/manga/:file', { schema: { hide: true } }, async (req, reply) => {
    const { file } = req.params as { file: string };
    const esWebp = file.endsWith('.webp');
    const esPng = file.endsWith('.png');
    // `/manga/` entra aquí con `file` vacío; se delega al manejador de no encontrado
    // para que pueda servir la página estática publicada en lugar de responder 404.
    if (!file || file === '.' || file === '..' || file.includes('/') || file.includes('\\')) {
      return reply.callNotFound();
    }
    if (!/^[a-z0-9-]+\.(?:png|webp|jpe?g)$/.test(file)) {
      reply.code(404);
      return { error: 'Not Found', message: 'Nombre de portada no válido.', statusCode: 404 };
    }
    try {
      const buf = await readFile(path.join(ROOT, 'api', 'public', 'manga', file));
      reply
        .type(esWebp ? 'image/webp' : esPng ? 'image/png' : 'image/jpeg')
        .header('cache-control', 'public, max-age=86400');
      return buf;
    } catch {
      reply.code(404);
      return { error: 'Not Found', message: `No existe ${file}.`, statusCode: 404 };
    }
  });

  app.get('/logo.png', { schema: { hide: true } }, async (_req, reply) => {
    if (!store.logo) {
      reply.code(404);
      return { error: 'Not Found', message: 'No existe public/logo.png.', statusCode: 404 };
    }
    reply.type('image/png').header('cache-control', 'public, max-age=86400');
    return store.logo;
  });
}
