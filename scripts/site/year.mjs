// The year in the foot of every page ("© 2026 JustEvery"). The synced pages and the homepage arms carry it by hand, so
// it went stale on 1 January 2027. The build writes the year it runs in (UTC), and not in site/, so a site:sync keeps it.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DIST } from './paths.mjs';

const YEAR = /© \d{4}(?= JustEvery\b)/g;

/** The same text with one fixed year, for lastmod.mjs: a new year alone is no new content. */
export const withoutYear = html => html.replace(YEAR, '© 2026');

/** Writes this year into the foot of every page; throws when no page has one, because then the wording has moved. */
export function sayThisYear(files) {
  const now = `© ${new Date().getUTCFullYear()}`;
  let said = 0;
  for (const file of files.filter(name => name.endsWith('.html'))) {
    const path = join(DIST, file);
    const html = readFileSync(path, 'utf8');
    if (html.search(YEAR) < 0) continue;
    said += 1;
    const next = html.replace(YEAR, now);
    if (next !== html) writeFileSync(path, next);
  }
  if (!said) throw new Error('no page has "© <year> JustEvery" in its foot: see scripts/site/year.mjs');
  return said;
}
