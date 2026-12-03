import { Type } from '@sinclair/typebox';
import type { FastifyInstance } from 'fastify';
import { ListEnvelope, Pagination, SupportCard } from '../schemas.js';
import { containsFold, equalsFold, norm, paginate, type Store } from '../store.js';
import { notFound } from './helpers.js';

export default async function supportCardRoutes(app: FastifyInstance, store: Store): Promise<void> {
  app.get(
    '/v1/support-cards',
    {
      schema: {
        tags: ['Cartas de apoyo'],
        summary: 'Listar cartas de apoyo',
        description: 'Cartas de apoyo con su tipo, rareza y cadena de eventos completa tal como aparece en el juego.',
        querystring: Type.Object({
          name: Type.Optional(Type.String({ description: 'Nombre exacto del personaje de apoyo.' })),
          nameLike: Type.Optional(Type.String()),
          type: Type.Optional(Type.String({ description: 'Speed | Stamina | Power | Guts | Wit | Friend | Pal | Group | Team', examples: ['Speed'] })),
          rarity: Type.Optional(Type.Union([Type.Literal('R'), Type.Literal('SR'), Type.Literal('SSR')], { examples: ['SSR'] })),
          hasEvents: Type.Optional(Type.Boolean({ description: 'true = sólo cartas con eventos documentados.' })),
          ...Pagination
        }),
        response: { 200: ListEnvelope(SupportCard) }
      }
    },
    async (req) => {
      const { name, nameLike, type, rarity, hasEvents, limit = 20, offset = 0 } = req.query as {
        name?: string;
        nameLike?: string;
        type?: string;
        rarity?: string;
        hasEvents?: boolean;
        limit?: number;
        offset?: number;
      };

      let rows = store.supportCards;
      if (name) rows = rows.filter((r) => equalsFold(r.name, name));
      if (nameLike) rows = rows.filter((r) => containsFold(r.name, nameLike));
      if (type) rows = rows.filter((r) => equalsFold(r.type, type));
      if (rarity) rows = rows.filter((r) => r.rarity === rarity.toUpperCase());
      if (hasEvents !== undefined) rows = rows.filter((r) => r.hasEvents === hasEvents);

      return paginate(rows, limit, offset);
    }
  );

  app.get(
    '/v1/support-cards/:id',
    {
      schema: {
        tags: ['Cartas de apoyo'],
        summary: 'Obtener una carta de apoyo por ID',
        params: Type.Object({ id: Type.String({ examples: ['10001'] }) }),
        response: { 200: SupportCard }
      }
    },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const card = store.byId.supportCards.get(id) ?? store.supportCards.find((c) => norm(c.name) === norm(id));
      if (!card) return notFound(reply, store, id, 'supportCard');
      return card;
    }
  );
}
