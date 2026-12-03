import { buildApp } from './app.js';

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '0.0.0.0';

const app = await buildApp();

try {
  await app.listen({ port, host });
  console.info(`\n  Uma Musume API escuchando en http://localhost:${port}`);
  console.info(`  Docs interactivos  → http://localhost:${port}/docs`);
  console.info(`  Spec OpenAPI 3.1   → http://localhost:${port}/openapi.json`);
  console.info(`  Estado             → http://localhost:${port}/health\n`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, async () => {
    await app.close();
    process.exit(0);
  });
}
