import { Type } from '@sinclair/typebox';
import type { FastifyInstance } from 'fastify';
import { Epithet, ListEnvelope, Pagination, Scenario } from '../schemas.js';
import { containsFold, equalsFold, paginate, type Store } from '../store.js';
import { notFound } from './helpers.js';

export default async function miscRoutes(app: FastifyInstance, store: Store): Promise<void> {
  app.get(
    '/v1/epithets',
    {
      schema: {
        tags: ['Epítetos'],
        summary: 'Listar epítetos (títulos)',
        description: 'Títulos desbloqueables con los requisitos literales del juego y los personajes a los que aplican.',
        querystring: Type.Object({
          name: Type.Optional(Type.String()),
          nameLike: Type.Optional(Type.String()),
          character: Type.Optional(Type.String({ description: 'Sólo epítetos de este personaje.', examples: ['Agnes Digital'] })),
          ...Pagination
        }),
        response: { 200: ListEnvelope(Epithet) }
      }
    },
    async (req) => {
      const { name, nameLike, character, limit = 20, offset = 0 } = req.query as {
        name?: string;
        nameLike?: string;
        character?: string;
        limit?: number;
        offset?: number;
      };
      let rows = store.epithets;
      if (name) rows = rows.filter((r) => equalsFold(r.name, name));
      if (nameLike) rows = rows.filter((r) => containsFold(r.name, nameLike));
      if (character) rows = rows.filter((r) => r.characters.some((c) => equalsFold(c, character)));
      return paginate(rows, limit, offset);
    }
  );

  app.get(
    '/v1/epithets/:id',
    {
      schema: {
        tags: ['Epítetos'],
        summary: 'Obtener un epíteto por slug',
        params: Type.Object({ id: Type.String({ examples: ['all-around-otaku'] }) }),
        response: { 200: Epithet }
      }
    },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const epithet = store.byId.epithets.get(id);
      if (!epithet) return notFound(reply, store, id, 'epithet');
      return epithet;
    }
  );

  app.get(
    '/v1/scenarios',
    {
      schema: {
        tags: ['Escenarios'],
        summary: 'Listar escenarios de entrenamiento',
        querystring: Type.Object({ name: Type.Optional(Type.String()), ...Pagination }),
        response: { 200: ListEnvelope(Scenario) }
      }
    },
    async (req) => {
      const { name, limit = 20, offset = 0 } = req.query as { name?: string; limit?: number; offset?: number };
      let rows = store.scenarios;
      if (name) rows = rows.filter((r) => equalsFold(r.name, name));
      return paginate(rows, limit, offset);
    }
  );

  app.get(
    '/v1/scenarios/:id',
    {
      schema: {
        tags: ['Escenarios'],
        summary: 'Obtener un escenario con todos sus eventos',
        params: Type.Object({ id: Type.String({ examples: ['ura-finale'] }) }),
        response: { 200: Scenario }
      }
    },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const scenario = store.byId.scenarios.get(id);
      if (!scenario) return notFound(reply, store, id, 'scenario');
      return scenario;
    }
  );
}
