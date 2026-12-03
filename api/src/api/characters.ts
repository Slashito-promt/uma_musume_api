import { Type } from '@sinclair/typebox';
import type { FastifyInstance } from 'fastify';
import { Aptitude, ListEnvelope, Pagination, Umamusume } from '../schemas.js';
import { containsFold, equalsFold, meetsAptitude, paginate, type Store } from '../store.js';
import { notFound } from './helpers.js';

const Surface = Type.Optional(Type.Union([Type.Literal('turf'), Type.Literal('dirt')], { description: 'Superficie a filtrar por aptitud.' }));
const Distance = Type.Optional(
  Type.Union([Type.Literal('sprint'), Type.Literal('mile'), Type.Literal('medium'), Type.Literal('long')], { description: 'Distancia a filtrar por aptitud.' })
);
const Style = Type.Optional(
  Type.Union([Type.Literal('front'), Type.Literal('pace'), Type.Literal('late'), Type.Literal('end')], {
    description: 'Estilo de carrera: front=Escapista, pace=Líder, late=Cerrador, end=Atacante final.'
  })
);

export default async function umamusumeRoutes(app: FastifyInstance, store: Store): Promise<void> {
  app.get(
    '/v1/umamusume',
    {
      schema: {
        tags: ['Umamusume'],
        summary: 'Listar umamusume (personajes)',
        description:
          'Lista paginada de personajes jugables con sus variantes (aptitudes y crecimiento), carreras obligatorias y desenlaces de carrera. Filtra por nombre exacto, por texto parcial y por aptitud mínima.',
        querystring: Type.Object({
          name: Type.Optional(Type.String({ description: 'Nombre exacto (insensible a mayúsculas/acentos).', examples: ['Special Week'] })),
          nameLike: Type.Optional(Type.String({ description: 'Subcadena dentro del nombre.', examples: ['week'] })),
          surface: Surface,
          distance: Distance,
          style: Style,
          minAptitude: Type.Optional(Aptitude),
          ...Pagination
        }),
        response: { 200: ListEnvelope(Umamusume) }
      }
    },
    async (req) => {
      const { name, nameLike, surface, distance, style, minAptitude = 'B', limit = 20, offset = 0 } = req.query as {
        name?: string;
        nameLike?: string;
        surface?: 'turf' | 'dirt';
        distance?: 'sprint' | 'mile' | 'medium' | 'long';
        style?: 'front' | 'pace' | 'late' | 'end';
        minAptitude?: string;
        limit?: number;
        offset?: number;
      };

      let rows = store.umamusume;
      if (name) rows = rows.filter((r) => equalsFold(r.name, name));
      if (nameLike) rows = rows.filter((r) => containsFold(r.name, nameLike));
      if (surface) rows = rows.filter((r) => r.variants.some((v) => meetsAptitude(v.aptitudes[surface], minAptitude)));
      if (distance) rows = rows.filter((r) => r.variants.some((v) => meetsAptitude(v.aptitudes[distance], minAptitude)));
      if (style) rows = rows.filter((r) => r.variants.some((v) => meetsAptitude(v.aptitudes[style], minAptitude)));

      return paginate(rows, limit, offset);
    }
  );

  app.get(
    '/v1/umamusume/:idOrSlug',
    {
      schema: {
        tags: ['Umamusume'],
        summary: 'Obtener un umamusume por slug o ID de carta',
        description: 'Acepta el slug del personaje (`special-week`) o el ID de una de sus variantes (`100101`).',
        params: Type.Object({ idOrSlug: Type.String({ examples: ['special-week', '100101'] }) }),
        response: { 200: Umamusume }
      }
    },
    async (req, reply) => {
      const { idOrSlug } = req.params as { idOrSlug: string };
      const direct = store.byId.umamusume.get(idOrSlug);
      if (direct) return direct;

      const byCard = store.umamusume.find((u) => u.variants.some((v) => v.cardId === idOrSlug));
      if (byCard) return byCard;

      return notFound(reply, store, idOrSlug, 'umamusume');
    }
  );
}
