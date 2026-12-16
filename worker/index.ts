import { Hono } from 'hono';
import { publicRoutes } from './routes/public';

// The API. Every route here lives under /api; all other paths are served
// from the built React app (see "assets" in wrangler.jsonc).
const app = new Hono<{ Bindings: Env }>().basePath('/api');

app.get('/health', (c) => c.json({ ok: true, service: 'bookthelook-api', time: new Date().toISOString() }));
app.route('/', publicRoutes);

app.notFound((c) => c.json({ error: 'Not found' }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: 'Something went wrong. Please try again.' }, 500);
});

export default app;
