// dist/ = site/ (the pages, as synced) + public/ (the repository's own files:
// seed marks, galleries and stills, reel posters, icons, brand.json,
// data/listings.json) + variations/<id>/ as h/<id>/ (the homepage A/B test's
// pages, from `npm run ab:sync`). Reels stay on R2 (assets.justevery.com):
// video files never go into dist. A path in two trees is an error, never an
// overwrite.
import { cpSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { ARM_PAGES, DIST, PUBLIC, SITE, VARIATIONS, filesUnder } from './paths.mjs';

const VIDEO = /\.(mp4|webm|mov|avi)$/i;

export function assemble() {
  if (!existsSync(join(SITE, 'index.html'))) {
    throw new Error('site/ is empty: run npm run site:sync first');
  }
  rmSync(DIST, { recursive: true, force: true });
  cpSync(SITE, DIST, { recursive: true });

  const site = new Set(filesUnder(SITE));
  const owned = filesUnder(PUBLIC).filter(file => !VIDEO.test(file));
  const clash = owned.filter(file => site.has(file));
  if (clash.length) {
    throw new Error(`site/ and public/ both have: ${clash.join(', ')}`);
  }
  for (const file of owned) {
    cpSync(join(PUBLIC, file), join(DIST, file));
  }
  if (existsSync(join(DIST, ARM_PAGES))) {
    throw new Error(`site/ or public/ has ${ARM_PAGES}/, the A/B test's pages`);
  }
  const variations = existsSync(VARIATIONS) ? filesUnder(VARIATIONS) : [];
  if (variations.length) cpSync(VARIATIONS, join(DIST, ARM_PAGES), { recursive: true });
  return { site: site.size, public: owned.length, variations: variations.length };
}
