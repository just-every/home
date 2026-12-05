import { armPage, type AbConfig } from '@/server/ab/arms';
import { armCookie, assign } from '@/server/ab/assign';
import { count, countLater } from '@/server/ab/counts';
import { requireDb } from '@/server/env';
import { ApiError, clientAddress } from '@/server/http';
import { takeRateLimit } from '@/server/rate-limit';

/** Asset response headers that must not reach /: caching validators, the /h/* noindex, the asset cache's status. */
const DROPPED = [
  'etag',
  'last-modified',
  'x-robots-tag',
  'cf-cache-status',
  'age',
];

/**
 * Whether a new cookie's count may be taken: the assignment count is rate
 * limited per address (RATE_LIMITER), so a script cannot pad an arm. Over the
 * limit, the page is served, the cookie is left as it was and the next visit
 * tries again. A
 * limiter that fails is logged and does not hold the visitor back.
 */
async function admitted(
  env: CloudflareEnv,
  request: Request
): Promise<boolean> {
  try {
    await takeRateLimit(env, 'assign', clientAddress(request));
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.code === 'rate_limited')
      return false;
    console.error('A/B assignment rate limit not checked', error);
    return true;
  }
}

/**
 * GET / (wrangler.toml run_worker_first): the homepage A/B test. The
 * visitor's arm (src/server/ab/assign.ts) is answered at / itself, no
 * redirect: control is the site's homepage, any other arm its /h/<id>/ page
 * (built with absolute addresses and control's head, so it works at either
 * and reads the same to search engines). A cookie is set only on a GET whose
 * count is admitted, and its count ('assigned' or 'forced') is written after
 * the answer, never failing the page; a HEAD or a rate-limited visit gets
 * the page and keeps whatever cookie it had. A prefetch or prerender is a GET like any
 * other. The answer is private and never stored, so no cache hands one visitor's
 * arm to another.
 */
export async function home(
  request: Request,
  env: CloudflareEnv,
  ctx: ExecutionContext,
  ab: AbConfig
): Promise<Response> {
  const url = new URL(request.url);
  const { arm, store } = assign(ab, request);
  const page = await env.ASSETS.fetch(new URL(armPage(arm), url), {
    method: request.method,
  });

  const headers = new Headers(page.headers);
  headers.set('cache-control', 'private, no-store');
  for (const name of DROPPED) headers.delete(name);
  if (
    store &&
    page.ok &&
    request.method === 'GET' &&
    (await admitted(env, request))
  ) {
    headers.append(
      'set-cookie',
      armCookie(store.value, url.protocol === 'https:')
    );
    countLater(ctx, store.measure, () =>
      count(requireDb(env), arm, store.measure)
    );
  }
  return new Response(page.body, { status: page.status, headers });
}
