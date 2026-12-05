// dist/_headers: the security headers the Next.js middleware used to set, for every page and file, and how long
// each kind of file may be cached. Cloudflare applies them to static files and redirects; the Worker's JSON answers
// (/api/*) carry their own.
// Caching: pages, stylesheets and scripts keep Cloudflare's default (`public, max-age=0, must-revalidate`, an ETag
// check on every use): their file names carry no content hash, so nothing about them may be cached as immutable, and
// the deploy's cache purge (and the next load) makes a release visible at once. A Cache-Control set here replaces
// that default for the matching files (checked under `wrangler dev`). Images and posters change rarely and are only
// ever replaced by a deploy: a day, then revalidated in the background for a week. The one font is never edited in
// place: a year. The A/B test's arm pages (/h/<id>/) are noindex: each is also the homepage for the visitors
// assigned to it (served at / by the Worker, which drops this header), and search engines see control there.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { ARM_PAGES, DIST, UNLISTED } from './paths.mjs';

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

const FONT_CACHE = 'public, max-age=31536000, immutable';
const IMAGE_CACHE = 'public, max-age=86400, stale-while-revalidate=604800';
const IMAGE_FOLDERS = ['/marks', '/seeds', '/video', '/img', '/og', '/data/tool-heroes'];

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
    `/${ARM_PAGES}/*`,
    '  X-Robots-Tag: noindex',
    ...[...UNLISTED].flatMap(page => [`/${page}*`, '  X-Robots-Tag: noindex']),
    '/kit/fonts/*',
    `  Cache-Control: ${FONT_CACHE}`,
    ...IMAGE_FOLDERS.flatMap(folder => [`${folder}/*`, `  Cache-Control: ${IMAGE_CACHE}`]),
  ];
  writeFileSync(join(DIST, '_headers'), `${rules.join('\n')}\n`);
}
