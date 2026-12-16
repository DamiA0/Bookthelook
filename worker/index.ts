import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { publicRoutes } from './routes/public';
import { adminRoutes } from './routes/admin';
import { accountRoutes } from './routes/account';
import { sendReminders } from './lib/reminders';

// The API. Every route here lives under /api; all other paths are served
// from the built React app (see "assets" in wrangler.jsonc).
const app = new Hono<{ Bindings: Env }>().basePath('/api');

app.get('/health', (c) => c.json({ ok: true, service: 'bookthelook-api', time: new Date().toISOString() }));
app.route('/', publicRoutes);
app.route('/admin', adminRoutes);
app.route('/account', accountRoutes);

app.notFound((c) => c.json({ error: 'Not found' }, 404));
app.onError((err, c) => {
  // Deliberate refusals (e.g. a cross-site form post blocked by the CSRF check) keep their own status.
  if (err instanceof HTTPException) return c.json({ error: err.status === 403 ? 'Request blocked.' : err.message }, err.status);
  console.error(err);
  return c.json({ error: 'Something went wrong. Please try again.' }, 500);
});

export default {
  fetch: app.fetch,
  // Called by the hourly Cron Trigger.
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(sendReminders(env).then((n) => console.log(`reminders sent: ${n}`)));
  },
} satisfies ExportedHandler<Env>;
