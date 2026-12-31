/**
 * Every address the old site served still lands on a page of the new one
 * (site/, through the redirects dist/_redirects is written from), so no
 * search result or old link ends on the 404 page.
 *
 *   npm test
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { COMPARISONS } from '../scripts/site/compare-data.mjs';
import { filesUnder, pagePaths, SITE } from '../scripts/site/paths.mjs';
import { redirectRules } from '../scripts/site/routes.mjs';

const pages = pagePaths(filesUnder(SITE)) as string[];
const isPage = (path: string) => pages.includes(path.slice(1));

/** Follows the exact and prefix rules once, as Cloudflare does. */
function land(path: string, rules: string[]): string {
  for (const rule of rules) {
    const [from, to] = rule.split(' ');
    if (from === path) return to;
    if (from.endsWith('/*') && path.startsWith(from.slice(0, -1))) return to;
  }
  return path;
}

const listings = JSON.parse(readFileSync('public/data/listings.json', 'utf8'))
  .listings as { slug: string }[];

/** The live sitemap on 3 Dec 2026, its trailing-slash forms, and older pages. */
const OLD = [
  '/',
  '/products',
  '/process',
  '/journey',
  '/contact',
  ...listings.map(({ slug }) => `/${slug}`),
  '/signup',
  '/docs',
  '/magi',
  '/hero/g',
  '/beacon',
];

test('old addresses land on a page of the new site', () => {
  const rules = redirectRules(pages);
  const lost = [...OLD, ...OLD.map(path => `${path}/`.replace('//', '/'))]
    .map(path => [path, land(path, rules)])
    .filter(([, to]) => !isPage(to));
  assert.deepEqual(lost, []);
});

test('every page answers its address without the slash with a 301', () => {
  const rules = new Set(redirectRules(pages));
  for (const page of pages.filter(Boolean)) {
    const bare = `/${page.slice(0, -1)}`;
    const rule = [...rules].find(line => line.startsWith(`${bare} `));
    assert.ok(rule, `${bare} is not redirected`);
    const [, to, status] = rule.split(' ');
    assert.equal(status, '301', `${bare} is not a 301`);
    assert.ok(isPage(to), `${bare} goes to no page`);
  }
});

test("a compared product's name leads to its comparison and hides no page", () => {
  const rules = redirectRules(pages);
  for (const { slug } of COMPARISONS) {
    assert.ok(!isPage(`/${slug}/`), `/${slug}/ is a page of its own`);
    for (const path of [`/${slug}`, `/${slug}/`]) {
      assert.equal(land(path, rules), `/compare/${slug}/`);
    }
  }
});
