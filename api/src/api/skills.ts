import { Type } from '@sinclair/typebox';
import type { FastifyInstance } from 'fastify';
import { ListEnvelope, Pagination, Skill } from '../schemas.js';
import { containsFold, equalsFold, paginate, type Store } from '../store.js';
import { notFound } from './helpers.js';

export default async function skillRoutes(app: FastifyInstance, store: Store): Promise<void> {
  app.get(
    '/v1/skills',
    {
      schema: {
        tags: ['Habilidades'],
        summary: 'Listar habilidades',
        description:
          'Habilidades con coste, descripción oficial, condición de activación (cruda, del master.mdb) y tier de comunidad. La condición es información directa del juego, no una interpretación.',
        querystring: Type.Object({
          name: Type.Optional(Type.String()),
          nameLike: Type.Optional(Type.String({ examples: ['uphill'] })),
          costMin: Type.Optional(Type.Integer({ description: 'Coste mínimo en puntos de habilidad.' })),
          costMax: Type.Optional(Type.Integer({ description: 'Coste máximo en puntos de habilidad.' })),
          tier: Type.Optional(Type.Integer({ minimum: 1, description: 'Tier de comunidad exacto (1 = mejor).' })),
          inherited: Type.Optional(Type.Boolean({ description: 'true = sólo habilidades heredables.' })),
          ...Pagination
        }),
        response: { 200: ListEnvelope(Skill) }
      }
    },
    async (req) => {
      const { name, nameLike, costMin, costMax, tier, inherited, limit = 20, offset = 0 } = req.query as {
        name?: string;
        nameLike?: string;
        costMin?: number;
        costMax?: number;
        tier?: number;
        inherited?: boolean;
        limit?: number;
        offset?: number;
      };

      let rows = store.skills;
      if (name) rows = rows.filter((r) => equalsFold(r.name, name));
      if (nameLike) rows = rows.filter((r) => containsFold(r.name, nameLike) || containsFold(r.description ?? '', nameLike));
      if (costMin !== undefined) rows = rows.filter((r) => r.cost != null && r.cost >= costMin);
      if (costMax !== undefined) rows = rows.filter((r) => r.cost != null && r.cost <= costMax);
      if (tier !== undefined) rows = rows.filter((r) => r.communityTier === tier);
      if (inherited !== undefined) rows = rows.filter((r) => r.inherited === inherited);

      return paginate(rows, limit, offset);
    }
  );

  app.get(
    '/v1/skills/:id',
    {
      schema: {
        tags: ['Habilidades'],
        summary: 'Obtener una habilidad por ID del juego',
        params: Type.Object({ id: Type.String({ examples: ['100381'] }) }),
        response: { 200: Skill }
      }
    },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const skill = store.byId.skills.get(id) ?? store.skills.find((s) => s.name.toLowerCase() === id.toLowerCase());
      if (!skill) return notFound(reply, store, id, 'skill');
      return skill;
    }
  );
}
