// dist/ = site/ (the pages, as synced) + public/ (the repository's own files:
// seed marks, galleries and stills, reel posters, icons, brand.json,
// data/listings.json). Reels stay on R2 (assets.justevery.com): video files
// never go into dist. A path in both trees is an error, never an overwrite.
import { cpSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { DIST, PUBLIC, SITE, filesUnder } from './paths.mjs';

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
  return { site: site.size, public: owned.length };
}
