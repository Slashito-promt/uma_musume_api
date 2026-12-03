import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { Type } from '@sinclair/typebox';
import type { FastifyInstance } from 'fastify';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const DIST = path.join(ROOT, 'data', 'dist');

const readJson = async <T>(file: string): Promise<T> =>
  JSON.parse(await readFile(file, 'utf8')) as T;

const fold = (value: string) =>
  value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase();

export default async function catalogRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    '/v1/characters',
    {
      schema: {
        tags: ['Catálogo'],
        summary: 'Roster unificado de personajes Global y Japón',
        description:
          'Lee data/dist/characters.json. Cada personaje y variante declara disponibilidad por servidor. La procedencia original se conserva en `fuentes` y `_meta`.',
        querystring: Type.Object({
          server: Type.Optional(Type.Union([
            Type.Literal('jp'),
            Type.Literal('global'),
            Type.Literal('jp-only')
          ])),
          nameLike: Type.Optional(Type.String({ minLength: 1, maxLength: 80 })),
          limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 100 })),
          offset: Type.Optional(Type.Integer({ minimum: 0 }))
        }),
        response: {
          200: Type.Object({
            total: Type.Integer(),
            limit: Type.Integer(),
            offset: Type.Integer(),
            generatedAt: Type.String(),
            sources: Type.Array(Type.Unknown()),
            data: Type.Array(Type.Unknown())
          })
        }
      }
    },
    async (req) => {
      const { server, nameLike, limit = 24, offset = 0 } = req.query as {
        server?: 'jp' | 'global' | 'jp-only';
        nameLike?: string;
        limit?: number;
        offset?: number;
      };
      const envelope = await readJson<{ generatedAt: string; sources: unknown[]; data: any[] }>(
        path.join(DIST, 'characters.json')
      );
      let rows = envelope.data ?? [];
      if (server === 'jp') rows = rows.filter((row) => row.servers?.jp);
      if (server === 'global') rows = rows.filter((row) => row.servers?.global);
      if (server === 'jp-only') rows = rows.filter((row) => row.servers?.jp && !row.servers?.global);
      if (nameLike) {
        const query = fold(nameLike.trim());
        rows = rows.filter((row) => fold(`${row.name} ${row.nameJa ?? ''}`).includes(query));
      }
      return {
        total: rows.length,
        limit,
        offset,
        generatedAt: envelope.generatedAt,
        sources: envelope.sources ?? [],
        data: rows.slice(offset, offset + limit)
      };
    }
  );

  app.get(
    '/v1/characters/:idOrCardId',
    {
      schema: {
        tags: ['Catálogo'],
        summary: 'Ficha de personaje por slug o card ID',
        params: Type.Object({ idOrCardId: Type.String({ minLength: 1, maxLength: 80 }) }),
        response: {
          200: Type.Unknown(),
          404: Type.Object({
            error: Type.String(),
            message: Type.String(),
            statusCode: Type.Integer(),
            hint: Type.String()
          })
        }
      }
    },
    async (req, reply) => {
      const { idOrCardId } = req.params as { idOrCardId: string };
      const envelope = await readJson<{ data: any[] }>(path.join(DIST, 'characters.json'));
      const character = (envelope.data ?? []).find((row) =>
        row.id === idOrCardId || row.variants?.some((variant: any) => String(variant.cardId) === idOrCardId)
      );
      if (character) return character;
      return reply.code(404).send({
        error: 'Not Found',
        message: `No existe personaje o variante "${idOrCardId}" en el roster unificado.`,
        statusCode: 404,
        hint: 'Consulta GET /v1/characters y filtra por server o nameLike.'
      });
    }
  );

  app.get(
    '/v1/media/anime',
    {
      schema: {
        tags: ['Medios'],
        summary: 'Episodios y apariciones audiovisuales indexadas',
        description: 'Registros relacionados a los personajes por wikilinks del resumen; las ausencias no prueban que no aparezca.',
        querystring: Type.Object({
          characterId: Type.Optional(Type.String()),
          production: Type.Optional(Type.String())
        }),
        response: {
          200: Type.Object({
            total: Type.Integer(),
            generatedAt: Type.String(),
            source: Type.Unknown(),
            data: Type.Array(Type.Unknown())
          })
        }
      }
    },
    async (req) => {
      const { characterId, production } = req.query as { characterId?: string; production?: string };
      const catalog = await readJson<{ source: unknown; generatedAt: string; entries: any[] }>(
        path.join(ROOT, 'data', 'media', 'anime.json')
      );
      let entries = catalog.entries ?? [];
      if (characterId) entries = entries.filter((entry) => entry.characterIds?.includes(characterId));
      if (production) entries = entries.filter((entry) => entry.production === production);
      return { total: entries.length, generatedAt: catalog.generatedAt, source: catalog.source, data: entries };
    }
  );

  app.get(
    '/v1/media/characters/:id',
    {
      schema: {
        tags: ['Medios'],
        summary: 'Sinopsis y apariciones audiovisuales de un personaje',
        params: Type.Object({ id: Type.String() }),
        response: {
          200: Type.Unknown(),
          404: Type.Object({
            error: Type.String(),
            message: Type.String(),
            statusCode: Type.Integer()
          })
        }
      }
    },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const catalog = await readJson<{ source: unknown; characterProfiles: any[] }>(
        path.join(ROOT, 'data', 'media', 'anime.json')
      );
      const profile = (catalog.characterProfiles ?? []).find((entry) => entry.characterId === id);
      if (profile) return profile;
      return reply.code(404).send({
        error: 'Not Found',
        message: `No hay una sinopsis con fuente registrada para "${id}".`,
        statusCode: 404
      });
    }
  );

  app.get(
    '/v1/media/manga',
    {
      schema: {
        tags: ['Medios'],
        summary: 'Mangas y cómics publicados del proyecto',
        description:
          'Cada obra incluye editorial/plataforma, autoría, sinopsis y la URL de la ficha consultada. La obra principal va marcada con role=principal.',
        querystring: Type.Object({ id: Type.Optional(Type.String()) }),
        response: {
          200: Type.Object({
            total: Type.Integer(),
            generatedAt: Type.String(),
            source: Type.Unknown(),
            data: Type.Array(Type.Unknown())
          })
        }
      }
    },
    async (req) => {
      const { id } = req.query as { id?: string };
      const catalog = await readJson<{ generatedAt: string; source: unknown; entries: any[] }>(
        path.join(ROOT, 'data', 'media', 'manga.json')
      );
      const rows = (catalog.entries ?? []).filter((entry) => (id ? entry.id === id : true));
      return {
        total: rows.length,
        generatedAt: catalog.generatedAt,
        source: catalog.source,
        data: rows
      };
    }
  );

  app.get(
    '/v1/party-dash',
    {
      schema: {
        tags: ['Medios'],
        summary: 'Ficha y apariciones conocidas de Party Dash',
        response: { 200: Type.Unknown() }
      }
    },
    async () => readJson(path.join(ROOT, 'data', 'party-dash', 'party-dash.json'))
  );
}
