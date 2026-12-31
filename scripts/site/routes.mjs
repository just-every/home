// The addresses justevery.com has served, and where each one goes now:
// dist/_redirects (applied by Cloudflare before any file is served),
// dist/sitemap.xml and dist/robots.txt. Every page folder also answers its
// address without the trailing slash with a 301, so the old site's links
// (/uptime, /contact) keep their search ranking. The A/B test's arm pages
// (/h/<id>/, noindex) and the unlisted pages (paths.mjs) are left out of the
// sitemap.
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { COMPARISONS } from './compare-data.mjs';
import { lastModified } from './lastmod.mjs';
import { ARM_PAGES, DIST, ORIGIN, UNLISTED } from './paths.mjs';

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
  // The talk page's first address (live 5 Dec 2026, on the first QR code) and
  // its address typed without the hyphen.
  ['/sydney', '/aie-sydney/'],
  ['/aiesydney', '/aie-sydney/'],
  // Typed wrongly by visitors in December 2026 (the site's own counts).
  ['/aieisydney', '/aie-sydney/'],
  ['/aiei-sydney', '/aie-sydney/'],
  ['/running', '/tools/running/'],
  // Sign-up addresses: the product takes people from its waitlist (Dec 2026).
  ['/join', '/waitlist/'],
  // The 2025 site, removed 12 Dec 2025.
  ['/signup', '/waitlist/'],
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
  // The name of a product typed as an address: visitors opened /zendesk,
  // /statuspage, /typeform, /sentry and /uptimerobot in December 2026 and met
  // "not found", though each has a comparison page.
  ...COMPARISONS.map(({ slug }) => [`/${slug}`, `/compare/${slug}/`]),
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

/**
 * A moved-page stub is never served (its address has a redirect rule, applied before any file), so none ships:
 * each must be a MOVED address, and its folder is removed from dist.
 */
export function removeStubs(stubs) {
  const moved = new Set(MOVED.map(([from]) => `${from.slice(1)}/`));
  for (const stub of stubs) {
    if (!moved.has(stub)) throw new Error(`/${stub} is a moved-page stub with no MOVED address in routes.mjs`);
    rmSync(join(DIST, stub), { recursive: true });
  }
}

export function writeRoutes(pages) {
  const rules = redirectRules(pages);
  writeFileSync(join(DIST, '_redirects'), `${rules.join('\n')}\n`);

  const listed = pages.filter(page => !page.startsWith(`${ARM_PAGES}/`) && !UNLISTED.has(page));
  const days = lastModified(listed);
  const urls = listed
    .map(page => `  <url><loc>${ORIGIN}/${page}</loc><lastmod>${days.get(page)}</lastmod></url>`)
    .join('\n');
  writeFileSync(
    join(DIST, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
  );
  writeFileSync(
    join(DIST, 'robots.txt'),
    `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${ORIGIN}/sitemap.xml\n`
  );
  return { redirects: rules.length, sitemap: listed.length };
}
