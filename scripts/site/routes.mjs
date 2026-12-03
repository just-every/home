// The addresses justevery.com has served, and where each one goes now:
// dist/_redirects (applied by Cloudflare before any file is served),
// dist/sitemap.xml and dist/robots.txt. Every page folder also answers its
// address without the trailing slash with a 301, so the old site's links
// (/uptime, /contact) keep their search ranking.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DIST, ORIGIN } from './paths.mjs';

/**
 * Old addresses with no page of the same name. From the live sitemap (3 Dec
 * 2026), the seeds the sync hides, the pages of earlier versions of the site
 * in this repository's history, and the new site's own moved pages.
 */
export const MOVED = [
  // Live until the switch.
  ['/products', '/tools/'],
  // The new site's moved pages (its products/, control/ and questions/ stubs).
  ['/control', '/how-it-works/control/'],
  ['/questions', '/keys/questions/'],
  // Retired seeds (src/data/hidden-seeds.json): their pages were withdrawn.
  ...['beacon', 'relay', 'ferry', 'lily', 'brook', 'delta', 'barrow', 'linen'].map(
    slug => [`/${slug}`, '/tools/']
  ),
  // The 2025 site, removed 12 Dec 2025.
  ['/signup', '/plans/'],
  ['/docs', '/how-it-works/'],
  ['/task', '/how-it-works/'],
  ['/mech', '/how-it-works/'],
  ['/future', '/journey/'],
  ['/stack', '/tools/'],
  ['/showcase', '/tools/running/'],
  ['/magi', '/'],
  ['/one', '/'],
  ['/ensemble', '/'],
  // Homepage experiments: numbered variants (Dec 2025), hero previews and
  // variants (Oct 2026), review pages.
  ...Array.from({ length: 10 }, (_, index) => [`/${index + 1}`, '/']),
];

/** Old address families, by prefix (Cloudflare splats). */
export const MOVED_PREFIXES = [
  ['/hero/*', '/'],
  ['/hero-preview/*', '/'],
  ['/v/*', '/'],
];

/** Pages that are only a moved-page stub (a meta refresh), never listed. */
export const isStub = html => /<meta http-equiv="refresh"/.test(html);

export function redirectRules(pages) {
  const lines = [];
  for (const [from, to] of MOVED) {
    lines.push(`${from} ${to} 301`, `${from}/ ${to} 301`);
  }
  const moved = new Set(MOVED.map(([from]) => `${from}/`));
  for (const page of pages) {
    const path = `/${page}`;
    if (page && !moved.has(path)) lines.push(`${path.slice(0, -1)} ${path} 301`);
  }
  // Splats last: Cloudflare matches the plain rules above faster.
  for (const [from, to] of MOVED_PREFIXES) lines.push(`${from} ${to} 301`);
  return lines;
}

export function writeRoutes(pages, stubs) {
  const rules = redirectRules(pages);
  writeFileSync(join(DIST, '_redirects'), `${rules.join('\n')}\n`);

  const listed = pages.filter(page => !stubs.has(page));
  const urls = listed
    .map(page => `  <url><loc>${ORIGIN}/${page}</loc></url>`)
    .join('\n');
  writeFileSync(
    join(DIST, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
  );
  writeFileSync(
    join(DIST, 'robots.txt'),
    `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`
  );
  return { redirects: rules.length, sitemap: listed.length };
}
