import Fastify from 'fastify';

const app = Fastify();
app.get('/manga/:file', async (req) => ({ params: req.params, url: req.url }));
await app.ready();
const res = await app.inject({ method: 'GET', url: '/manga/' });
console.log(res.statusCode, res.body);
await app.close();
