// dist/_headers: the security headers the Next.js middleware used to set,
// for every page and file. Cloudflare applies them to static files and
// redirects; the Worker's JSON answers (/api/*) carry their own.
// Files keep Cloudflare's default caching (revalidate on every use, by ETag):
// the site's file names carry no content hash, so nothing may be cached as
// immutable, and the deploy purges the zone cache.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DIST } from './paths.mjs';

/**
 * 'unsafe-inline' scripts: the homepage's import map and the search forms'
 * onsubmit attributes. Images may come from any https host (the seeds'
 * screens), reels from assets.justevery.com, the one embedded film from
 * youtube-nocookie.com. Nothing else is loaded from elsewhere.
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "connect-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https:",
  "media-src 'self' blob: data: https:",
  "font-src 'self'",
  'frame-src https://www.youtube-nocookie.com',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ');

export function writeHeaders() {
  const rules = [
    '/*',
    `  Content-Security-Policy: ${CSP}`,
    '  X-Content-Type-Options: nosniff',
    '  X-Frame-Options: SAMEORIGIN',
    '  Referrer-Policy: origin-when-cross-origin',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()',
    '/404',
    '  X-Robots-Tag: noindex',
  ];
  writeFileSync(join(DIST, '_headers'), `${rules.join('\n')}\n`);
}
