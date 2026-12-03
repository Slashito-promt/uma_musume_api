import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { search, type IndexedEntry } from '../search.js';
import type { Store } from '../store.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

/**
 * 404 útil: en vez de un "not found" seco, devuelve las coincidencias más
 * probables para que quien consume la API corrija la búsqueda al instante.
 */
export function notFound(reply: FastifyReply, store: Store, term: string, entity?: string): void {
  const suggestions = search(store.index, term, 5, entity ? [entity] : undefined).map((s) => ({
    entity: s.entry.entity,
    id: s.entry.id,
    name: s.entry.name,
    score: s.score
  }));

  reply.code(404).send({
    error: 'Not Found',
    message: `No existe ningún registro para "${term}".`,
    statusCode: 404,
    hint: suggestions.length
      ? '¿Quizá buscabas alguna de estas coincidencias?'
      : 'Revisa el listado en GET /v1/sources o usa GET /v1/search.',
    suggestions
  });
}

/** Registra un 404 genérico para que Fastify no devuelva HTML/JSON sin forma. */
export function registerNotFound(app: FastifyInstance, store: Store): void {
  app.setNotFoundHandler(async (req, reply) => {
    if (req.method === 'GET' && String(req.headers.accept ?? '').includes('text/html')) {
      const pathname = new URL(req.url, 'http://localhost').pathname;
      // Las rutas estáticas compiten con `/manga/:file`; se normaliza la barra final antes de comparar.
      const cleanPath = pathname.replace(/\/+$/, '') || '/';
      const staticPage =
        cleanPath === '/personajes' ||
        cleanPath === '/versiones' ||
        cleanPath === '/anime' ||
        cleanPath === '/manga' ||
        cleanPath === '/party-dash' ||
        cleanPath === '/fuentes';
      const characterPage = /^\/personajes\/[a-z0-9-]+$/.test(cleanPath);
      const publicAssetMatch = cleanPath.match(/^\/(favicon\.svg)$/);
      const assetMatch = cleanPath.match(/^\/_astro\/([A-Za-z0-9._-]+\.(?:js|css|woff2|svg|png|webp))$/);

      if (staticPage || characterPage) {
        const relative = `${cleanPath.slice(1)}/index.html`;
        try {
          const html = await readFile(path.join(ROOT, 'api', 'public', 'site', relative));
          reply.type('text/html; charset=utf-8').header('cache-control', 'public, max-age=60');
          return reply.send(html);
        } catch {
          // A route that isn't present in the generated site falls through to the JSON 404.
        }
      }

      if (publicAssetMatch?.[1]) {
        try {
          const asset = await readFile(path.join(ROOT, 'api', 'public', 'site', publicAssetMatch[1]));
          reply.type('image/svg+xml').header('cache-control', 'public, max-age=86400');
          return reply.send(asset);
        } catch {
          // Optional site assets fall through to the JSON 404.
        }
      }

      if (assetMatch?.[1]) {
        const file = assetMatch[1];
        const contentTypes: Record<string, string> = {
          '.js': 'text/javascript; charset=utf-8',
          '.css': 'text/css; charset=utf-8',
          '.woff2': 'font/woff2',
          '.svg': 'image/svg+xml',
          '.png': 'image/png',
          '.webp': 'image/webp'
        };
        try {
          const asset = await readFile(path.join(ROOT, 'api', 'public', 'site', '_astro', file));
          const extension = path.extname(file);
          reply.type(contentTypes[extension] ?? 'application/octet-stream')
            .header('cache-control', 'public, max-age=31536000, immutable');
          return reply.send(asset);
        } catch {
          // Missing assets use the same JSON 404 shape below.
        }
      }
    }

    reply.code(404).send({
      error: 'Not Found',
      message: `Ruta desconocida: ${req.method} ${req.url}`,
      statusCode: 404,
      hint: 'Consulta la documentación interactiva en /docs o el spec en /openapi.json.',
      entities: store.entityNames
    });
  });
}
