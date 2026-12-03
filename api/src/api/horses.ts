import { Type } from '@sinclair/typebox';
import type { FastifyInstance } from 'fastify';
import { Horse, ListEnvelope, Pagination } from '../schemas.js';
import { containsFold, equalsFold, paginate, type Store } from '../store.js';
import { notFound } from './helpers.js';

export default async function horseRoutes(app: FastifyInstance, store: Store): Promise<void> {
  app.get(
    '/v1/horses',
    {
      schema: {
        tags: ['Caballos reales'],
        summary: 'Listar los caballos reales en que se basan las umamusume',
        description:
          'Ficha del caballo real de cada personaje (padre, madre, criador, propietario, entrenador, récord, ganancias, grandes victorias y sinopsis biográfica), con la revisión de Wikipedia a la que está anclada.',
        querystring: Type.Object({
          name: Type.Optional(Type.String()),
          nameLike: Type.Optional(Type.String()),
          sire: Type.Optional(Type.String({ description: 'Filtra por padre.', examples: ['Sunday Silence'] })),
          dam: Type.Optional(Type.String({ description: 'Filtra por madre.' })),
          foaledYear: Type.Optional(Type.Integer({ description: 'Año de nacimiento.', examples: [2009] })),
          source: Type.Optional(
            Type.Union([Type.Literal('wikipedia-en'), Type.Literal('wikipedia-ja'), Type.Literal('both')], { description: 'Idioma(s) de la fuente.' })
          ),
          ...Pagination
        }),
        response: { 200: ListEnvelope(Horse) }
      }
    },
    async (req) => {
      const { name, nameLike, sire, dam, foaledYear, source, limit = 20, offset = 0 } = req.query as {
        name?: string;
        nameLike?: string;
        sire?: string;
        dam?: string;
        foaledYear?: number;
        source?: string;
        limit?: number;
        offset?: number;
      };

      let rows = store.horses;
      if (name) rows = rows.filter((r) => equalsFold(r.name, name));
      if (nameLike) rows = rows.filter((r) => containsFold(r.name, nameLike) || containsFold(r.nameJa ?? '', nameLike));
      if (sire) rows = rows.filter((r) => equalsFold(r.sire ?? '', sire));
      if (dam) rows = rows.filter((r) => equalsFold(r.dam ?? '', dam));
      if (foaledYear !== undefined) rows = rows.filter((r) => r.foaled?.startsWith(String(foaledYear)));
      if (source) rows = rows.filter((r) => r.source === source);

      return paginate(rows, limit, offset);
    }
  );

  app.get(
    '/v1/horses/:id',
    {
      schema: {
        tags: ['Caballos reales'],
        summary: 'Obtener el caballo real de un personaje',
        description: 'Acepta el slug del caballo, que es el mismo que el del personaje (p. ej. `gold-ship`).',
        params: Type.Object({ id: Type.String({ examples: ['gold-ship'] }) }),
        response: { 200: Horse }
      }
    },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const horse = store.byId.horses.get(id);
      if (horse) return horse;

      // Si no hay ficha propia, se intenta a través del personaje.
      const uma = store.byId.umamusume.get(id);
      if (uma?.realHorse) return uma.realHorse;

      return notFound(reply, store, id, 'horse');
    }
  );
}
