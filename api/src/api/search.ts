import { Type } from '@sinclair/typebox';
import type { FastifyInstance } from 'fastify';
import { SearchHit } from '../schemas.js';
import { search as runSearch } from '../search.js';
import type { Store } from '../store.js';

const ENTITIES = ['umamusume', 'supportCard', 'skill', 'race', 'epithet', 'scenario'] as const;

const SearchResponse = Type.Object({
  query: Type.String(),
  total: Type.Integer({ description: 'Coincidencias encontradas antes de paginar.' }),
  returned: Type.Integer(),
  limit: Type.Integer(),
  data: Type.Array(SearchHit)
});

export default async function searchRoutes(app: FastifyInstance, store: Store): Promise<void> {
  app.get(
    '/v1/search',
    {
      schema: {
        tags: ['Búsqueda'],
        summary: 'Búsqueda tolerante con ranking por exactitud',
        description: [
          'Busca en **personajes, cartas de apoyo, habilidades, carreras, epítetos y escenarios** con el mismo motor (y el mismo orden) que muestra Swagger UI.',
          '',
          'Ranking:',
          '- `1000` → coincidencia **exacta** (o alias exacto).  ',
          '- `700` → prefijo del nombre completo.  ',
          '- `400` → prefijo de algún token del nombre.  ',
          '- `250` → subcadena.  ',
          '- `90` → tolerancia a erratas (Levenshtein ≤ 1).  ',
          '- `60` → aparece en la descripción.'
        ].join('\n'),
        querystring: Type.Object({
          q: Type.String({ minLength: 1, description: 'Texto a buscar.', examples: ['special week', 'tokai teio', 'uphill'] }),
          entities: Type.Optional(
            Type.String({ description: `Entidades separadas por coma. Válidas: ${ENTITIES.join(', ')}.`, examples: ['umamusume,skill'] })
          ),
          limit: Type.Integer({ minimum: 1, maximum: 100, default: 10, description: 'Resultados por entidad.' })
        }),
        response: { 200: SearchResponse }
      }
    },
    async (req) => {
      const { q, entities, limit = 10 } = req.query as { q: string; entities?: string; limit?: number };
      const wanted = entities
        ? entities
            .split(',')
            .map((e) => e.trim())
            .filter((e) => (ENTITIES as readonly string[]).includes(e))
        : undefined;

      const hits = runSearch(store.index, q, limit, wanted);
      return {
        query: q,
        total: runSearch(store.index, q, 10_000, wanted).length,
        returned: hits.length,
        limit,
        data: hits.map((h) => ({
          entity: h.entry.entity,
          id: h.entry.id,
          name: h.entry.name,
          subtitle: h.entry.subtitle ?? null,
          score: Math.round(h.score * 100) / 100,
          exact: h.exact,
          matched: h.matched
        }))
      };
    }
  );
}
