// The <lastmod> of each sitemap entry, kept true: scripts/site/lastmod.json remembers a hash of every page's built
// HTML and the day that hash was first seen. A page whose content is unchanged keeps its day; a page that changed
// (or is new) gets today. A local build rewrites the file (commit it with the sync); a CI build ($CI) only reads it,
// so a page changed since the file was last committed shows the day of the deploy that published it.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DIST, ROOT } from './paths.mjs';
import { withoutYear } from './year.mjs';

const LEDGER = join(ROOT, 'scripts/site/lastmod.json');
const today = () => new Date().toISOString().slice(0, 10);

export function lastModified(pages) {
  const known = existsSync(LEDGER) ? JSON.parse(readFileSync(LEDGER, 'utf8')) : {};
  const next = {};
  const days = new Map();
  for (const page of pages) {
    const key = page || '/';
    const hash = createHash('sha256')
      .update(withoutYear(readFileSync(join(DIST, page, 'index.html'), 'utf8')))
      .digest('hex')
      .slice(0, 16);
    const day = known[key]?.hash === hash ? known[key].day : today();
    next[key] = { hash, day };
    days.set(page, day);
  }
  if (!process.env.CI) {
    writeFileSync(LEDGER, `${JSON.stringify(next, null, 1)}\n`);
  }
  return days;
}
