/**
 * The justevery.com Worker. Static assets (dist/, built by
 * `npm run build:cloudflare`) answer every page, redirect and 404 before this
 * code runs; wrangler.toml sends only /api/* here.
 */
import { contact } from './routes/contact';
import { events } from './routes/events';
import { match } from './routes/match';
import { suggest } from './routes/suggest';
import { tokens } from './routes/tokens';
import { waitlist } from './routes/waitlist';

type Handler = (
  request: Request,
  env: CloudflareEnv,
  ctx: ExecutionContext
) => Promise<Response>;

const ROUTES: Record<string, { method: string; handler: Handler }> = {
  '/api/contact': { method: 'POST', handler: contact },
  '/api/events': { method: 'POST', handler: events },
  '/api/match': { method: 'POST', handler: match },
  '/api/suggest': { method: 'POST', handler: suggest },
  '/api/tokens': { method: 'GET', handler: tokens },
  '/api/waitlist': { method: 'POST', handler: waitlist },
};

const NO_STORE = { 'cache-control': 'no-store' };

function refuse(status: number, code: string, message: string, allow?: string) {
  return Response.json(
    { error: { code, message } },
    { status, headers: allow ? { ...NO_STORE, allow } : NO_STORE }
  );
}

export default {
  async fetch(
    request: Request,
    env: CloudflareEnv,
    ctx: ExecutionContext
  ): Promise<Response> {
    const route = ROUTES[new URL(request.url).pathname];
    if (!route) return refuse(404, 'not_found', 'There is no such endpoint.');
    if (request.method !== route.method) {
      return refuse(
        405,
        'method_not_allowed',
        `Use ${route.method}.`,
        route.method
      );
    }
    return route.handler(request, env, ctx);
  },
} satisfies ExportedHandler<CloudflareEnv>;
