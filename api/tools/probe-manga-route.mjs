import { buildApp } from '../src/app.js';

const app = await buildApp();
await app.ready();

const res = await app.inject({ method: 'GET', url: '/manga/', headers: { accept: 'text/html' } });
console.log('status', res.statusCode);
console.log('cuerpo:', res.body.slice(0, 300));

await app.close();
