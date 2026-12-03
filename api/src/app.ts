import Fastify from 'fastify';
import type { FastifyError } from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { loadStore, type Store } from './store.js';
import metaRoutes from './api/meta.js';
import { registerNotFound } from './api/helpers.js';
import charactersRoutes from './api/characters.js';
import supportCardRoutes from './api/cards.js';
import skillRoutes from './api/skills.js';
import raceRoutes from './api/races.js';
import miscRoutes from './api/misc.js';
import searchRoutes from './api/search.js';
import catalogRoutes from './api/catalog.js';

export async function buildApp() {
  const store: Store = await loadStore();

  const app = Fastify({
    logger: { level: process.env.LOG_LEVEL ?? 'info' }
  }).withTypeProvider<TypeBoxTypeProvider>();

  if (!store.ready) {
    app.log.warn('data/dist está vacío. Ejecuta `npm run data:all` para sincronizar y construir los datos.');
  }

  await app.register(swagger, {
    openapi: {
      openapi: '3.1.0',
      info: {
        title: 'Uma Musume: Pretty Derby API',
        version: '0.1.0',
        summary: 'Datos del juego Uma Musume: Pretty Derby con trazabilidad de fuente.',
        description:
          'API REST de consulta de datos de **Uma Musume: Pretty Derby**: roster unificado Global/JP, umamusume, cartas de apoyo, habilidades, carreras, epítetos, escenarios y medios.\n\n' +
          'Cada registro incluye `_meta` con la fuente exacta (URL anclada a commit, archivo, fecha y sha256), de modo que cualquier dato servido puede contrastarse con su origen en `GET /v1/sources`.',
        license: { name: 'MIT' }
      },
      servers: [{ url: 'http://localhost:3000', description: 'Desarrollo local' }],
      tags: [
        { name: 'Umamusume', description: 'Personajes jugables, variantes, aptitudes y objetivos de carrera.' },
        { name: 'Cartas de apoyo', description: 'Support cards y sus cadenas de eventos.' },
        { name: 'Habilidades', description: 'Skills con coste, condiciones y tier.' },
        { name: 'Carreras', description: 'Calendario de carreras del modo historia.' },
        { name: 'Epítetos', description: 'Títulos desbloqueables y requisitos.' },
        { name: 'Escenarios', description: 'Escenarios de entrenamiento y sus eventos.' },
        { name: 'Búsqueda', description: 'Búsqueda tolerante con ranking de exactitud.' },
        { name: 'Metadatos', description: 'Salud del servicio y auditoría de procedencia.' },
        { name: 'Catálogo', description: 'Roster unificado de los servidores Global y Japón (135 personajes).' },
        { name: 'Medios', description: 'Apariciones audiovisuales y títulos derivados.' }
      ]
    },
    hideUntagged: false
  });

  await app.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: { docExpansion: 'list', deepLinking: true, filter: true, tryItOutEnabled: true },
    theme: { title: 'Uma Musume API · Docs' }
  });

  // Errores de validación con forma predecible y accionable.
  // IMPORTANTE: debe registrarse ANTES de las rutas, o los plugins encapsulados
  // heredan el manejador por defecto de Fastify.
  app.setErrorHandler((err: FastifyError, req, reply) => {
    const status = err.statusCode ?? 500;
    const isValidation = Boolean(err.validation) || err.code === 'FST_ERR_VALIDATION';
    if (isValidation) {
      reply.code(400).send({
        error: 'Bad Request',
        message: 'Parámetros inválidos.',
        statusCode: 400,
        validation: err.validation?.length ? err.validation : [{ message: err.message }],
        hint: 'Revisa los tipos y valores permitidos en /docs.'
      });
      return;
    }
    reply.code(status).send({
      error: err.name || 'Error',
      message: err.message,
      statusCode: status,
      hint: status === 500 ? 'Revisa los logs del servidor.' : undefined
    });
  });

  await app.register(async (i) => metaRoutes(i, store));
  await app.register(async (i) => charactersRoutes(i, store));
  await app.register(async (i) => supportCardRoutes(i, store));
  await app.register(async (i) => skillRoutes(i, store));
  await app.register(async (i) => raceRoutes(i, store));
  await app.register(async (i) => miscRoutes(i, store));
  await app.register(async (i) => searchRoutes(i, store));
  await app.register(async (i) => catalogRoutes(i));

  app.get('/openapi.json', { schema: { hide: true } }, async () => app.swagger());

  registerNotFound(app, store);
  return app;
}
