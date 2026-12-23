/**
 * The justevery.com Worker. Static assets (dist/, built by
 * `npm run build:cloudflare`) answer every page, redirect and 404 before this
 * code runs; wrangler.toml sends only /api/* and / (the homepage A/B test)
 * here.
 */
import { AB_CONFIG, type AbConfig } from '@/server/ab/arms';

import { contact } from './routes/contact';
import { deskUsage } from './routes/desk';
import { events } from './routes/events';
import { home } from './routes/home';
import { match } from './routes/match';
import { suggest } from './routes/suggest';
import { tokens } from './routes/tokens';
import { waitlist } from './routes/waitlist';

type Handler = (
  request: Request,
  env: CloudflareEnv,
  ctx: ExecutionContext,
  ab: AbConfig
) => Promise<Response>;

const ROUTES: Record<string, { method: string; handler: Handler }> = {
  '/': { method: 'GET', handler: home },
  '/api/contact': { method: 'POST', handler: contact },
  '/api/desk/usage': { method: 'GET', handler: deskUsage() },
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

/** The Worker for an A/B test configuration (tests pass their own). */
export function createWorker(ab: AbConfig = AB_CONFIG) {
  return {
    async fetch(
      request: Request,
      env: CloudflareEnv,
      ctx: ExecutionContext
    ): Promise<Response> {
      const route = ROUTES[new URL(request.url).pathname];
      if (!route) return refuse(404, 'not_found', 'There is no such endpoint.');
      const method = request.method === 'HEAD' ? 'GET' : request.method;
      if (method !== route.method) {
        return refuse(
          405,
          'method_not_allowed',
          `Use ${route.method}.`,
          route.method
        );
      }
      return route.handler(request, env, ctx, ab);
    },
  } satisfies ExportedHandler<CloudflareEnv>;
}

export default createWorker();
