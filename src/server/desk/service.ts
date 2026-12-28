import { requireDb } from '../env';

/**
 * The public half of the key the company's manager signs its reads with. It is
 * not a secret: it can only check a signature. To close the reads for good,
 * empty this string or remove the routes.
 */
export const DESK_PUBLIC_KEY = 'YbFAwgrjp35FX_E7oFzP334dNu8xpONieCWLB6yJi68';

/** How far a request's time may be from ours. */
export const DESK_WINDOW_MS = 5 * 60 * 1000;

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const text = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(text, char => char.charCodeAt(0));
  } catch {
    return null;
  }
}

/**
 * Whether the request is signed by the manager's key, now: an Ed25519
 * signature, in x-desk-signature, of "GET", the path and the query, whose
 * `at` is the time in milliseconds.
 */
export async function isSignedByDesk(
  request: Request,
  publicKey = DESK_PUBLIC_KEY,
  now = Date.now()
): Promise<boolean> {
  const url = new URL(request.url);
  const at = Number(url.searchParams.get('at') || NaN);
  if (!(Math.abs(now - at) <= DESK_WINDOW_MS)) return false;
  const raw = fromBase64Url(publicKey);
  const signature = fromBase64Url(
    request.headers.get('x-desk-signature') ?? ''
  );
  if (raw?.length !== 32 || signature?.length !== 64) return false;
  const key = await crypto.subtle.importKey('raw', raw, 'Ed25519', false, [
    'verify',
  ]);
  const signed = new TextEncoder().encode(`GET\n${url.pathname}${url.search}`);
  return crypto.subtle.verify('Ed25519', key, signature, signed);
}

/** Days of counts in one answer. */
export const DESK_DAYS = 30;

const SINCE = `strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-${DESK_DAYS} days')`;
const UNTIL = `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;
const VIEWS = `FROM page_views WHERE device != 'bot' AND created_at >= ${SINCE}`;

const COUNTS = {
  days: `SELECT substr(created_at, 1, 10) AS day, device, COUNT(*) AS views
    ${VIEWS} GROUP BY day, device ORDER BY day, device`,
  paths: `SELECT path, COUNT(*) AS views ${VIEWS}
    GROUP BY path ORDER BY views DESC, path LIMIT 100`,
  // Which page was seen on which day, so that a change can be judged by the
  // days after it.
  pages: `SELECT substr(created_at, 1, 10) AS day, path, COUNT(*) AS views
    ${VIEWS} GROUP BY day, path ORDER BY day DESC, views DESC, path LIMIT 3000`,
  sources: `SELECT LOWER(utm_source) AS source, COUNT(*) AS views ${VIEWS}
    AND utm_source IS NOT NULL GROUP BY source ORDER BY views DESC LIMIT 50`,
  events: `SELECT substr(created_at, 1, 10) AS day, name, detail,
      (SELECT path FROM page_views WHERE view_id = events.view_id LIMIT 1) AS page,
      COUNT(*) AS count, MAX(created_at) AS last
    FROM events WHERE created_at >= ${SINCE}
      AND view_id NOT IN (SELECT view_id FROM page_views WHERE device = 'bot')
    GROUP BY day, name, detail, page ORDER BY last DESC LIMIT 500`,
  // Count the first receipt only and discard conflicting uses of a view id.
  // The latest landing behind each copy day can rule out a day made up
  // entirely of tabs opened before listing. Intraday boundaries stay unknown.
  uptimePlacement: `WITH tagged AS MATERIALIZED (
    SELECT substr(v.created_at, 1, 10) AS landed,
      (SELECT substr(MIN(e.created_at), 1, 10) FROM events e
       WHERE e.view_id = v.view_id AND e.name = 'command_copied' AND e.detail = 'uptime'
         AND e.created_at >= v.created_at AND e.created_at < ${UNTIL}) AS copied
    FROM page_views v
    WHERE v.created_at >= ${SINCE} AND v.created_at < ${UNTIL}
      AND v.device != 'bot' AND v.path IN ('/uptime/', '/uptime/#keep-h')
      AND LOWER(v.utm_source) = 'awesome-cloudflare-uptime'
      AND v.utm_campaign IS NULL AND v.utm_content IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM page_views x WHERE x.view_id = v.view_id AND (
          x.id < v.id OR x.device != v.device OR x.path != v.path
          OR x.utm_source IS NOT v.utm_source OR x.utm_campaign IS NOT NULL
          OR x.utm_content IS NOT NULL
        )
      )
  )
  SELECT day, COUNT(*) FILTER (WHERE landing IS NULL) AS views,
    COUNT(landing) AS copy_views, MAX(landing) AS latest_copy_landing_day
  FROM (
    SELECT landed AS day, NULL AS landing FROM tagged
    UNION ALL
    SELECT copied, landed FROM tagged WHERE copied IS NOT NULL
  ) GROUP BY day ORDER BY day`,
} as const;

/**
 * The usage log as counts, bots left out: page views by day, path and source,
 * and events (script errors among them) by day and the page they were on. No visitor's row is in it.
 */
export async function readDeskCounts(
  env: CloudflareEnv
): Promise<Record<keyof typeof COUNTS, Record<string, unknown>[]>> {
  const db = requireDb(env);
  const [days, paths, pages, sources, events, uptimePlacement] = await db.batch<
    Record<string, unknown>
  >(Object.values(COUNTS).map(sql => db.prepare(sql)));
  return {
    days: days.results,
    paths: paths.results,
    pages: pages.results,
    sources: sources.results,
    events: events.results,
    uptimePlacement: uptimePlacement.results,
  };
}
