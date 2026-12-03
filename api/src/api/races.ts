import { Type } from '@sinclair/typebox';
import type { FastifyInstance } from 'fastify';
import { ListEnvelope, Pagination, Race } from '../schemas.js';
import { containsFold, equalsFold, paginate, type Store } from '../store.js';
import { notFound } from './helpers.js';

export default async function raceRoutes(app: FastifyInstance, store: Store): Promise<void> {
  app.get(
    '/v1/races',
    {
      schema: {
        tags: ['Carreras'],
        summary: 'Listar carreras del calendario',
        description: 'Carreras con hipódromo, dirección, grado, superficie, distancia y aficionados requeridos.',
        querystring: Type.Object({
          name: Type.Optional(Type.String()),
          nameLike: Type.Optional(Type.String({ examples: ['derby'] })),
          grade: Type.Optional(Type.Union([Type.Literal('G1'), Type.Literal('G2'), Type.Literal('G3')], { examples: ['G1'] })),
          terrain: Type.Optional(Type.Union([Type.Literal('Turf'), Type.Literal('Dirt')])),
          track: Type.Optional(Type.String({ description: 'Hipódromo exacto, p. ej. Tokyo, Hanshin, Nakayama.' })),
          distanceType: Type.Optional(Type.Union([Type.Literal('Sprint'), Type.Literal('Mile'), Type.Literal('Medium'), Type.Literal('Long')])),
          distanceMin: Type.Optional(Type.Integer({ description: 'Distancia mínima en metros.' })),
          distanceMax: Type.Optional(Type.Integer({ description: 'Distancia máxima en metros.' })),
          ...Pagination
        }),
        response: { 200: ListEnvelope(Race) }
      }
    },
    async (req) => {
      const q = req.query as Record<string, string | number | undefined>;
      const limit = Number(q.limit ?? 20);
      const offset = Number(q.offset ?? 0);

      let rows = store.races;
      if (q.name) rows = rows.filter((r) => equalsFold(r.name, String(q.name)));
      if (q.nameLike) rows = rows.filter((r) => containsFold(r.name, String(q.nameLike)));
      if (q.grade) rows = rows.filter((r) => r.grade === q.grade);
      if (q.terrain) rows = rows.filter((r) => r.terrain === q.terrain);
      if (q.track) rows = rows.filter((r) => equalsFold(r.track ?? '', String(q.track)));
      if (q.distanceType) rows = rows.filter((r) => r.distanceType === q.distanceType);
      if (q.distanceMin !== undefined) rows = rows.filter((r) => r.distanceMeters != null && r.distanceMeters >= Number(q.distanceMin));
      if (q.distanceMax !== undefined) rows = rows.filter((r) => r.distanceMeters != null && r.distanceMeters <= Number(q.distanceMax));

      return paginate(rows, limit, offset);
    }
  );

  app.get(
    '/v1/races/:id',
    {
      schema: {
        tags: ['Carreras'],
        summary: 'Obtener una carrera por slug',
        params: Type.Object({ id: Type.String({ examples: ['japan-dirt-derby-senior-class-july-first-half'] }) }),
        response: { 200: Race }
      }
    },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const race = store.byId.races.get(id);
      if (!race) return notFound(reply, store, id, 'race');
      return race;
    }
  );
}
