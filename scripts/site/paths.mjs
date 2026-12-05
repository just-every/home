// Where the site build reads and writes, and the address it is served at.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const SITE = join(ROOT, 'site');
export const PUBLIC = join(ROOT, 'public');
export const DIST = join(ROOT, 'dist');
export const ORIGIN = 'https://justevery.com';

/**
 * The homepage A/B test: its arms and their weights, and its planned visitors per arm (src/ab/arms.json, weights
 * read by the Worker too), the variation pages `npm run ab:sync` brings in (variations/<id>/) and the address each is
 * served at besides / (/h/<id>/).
 */
export const ARMS_FILE = join(ROOT, 'src/ab/arms.json');
export const VARIATIONS = join(ROOT, 'variations');
export const ARM_PAGES = 'h';
export const CONTROL = 'control';

/** Pages reached only by an address handed out in person (the talk's QR code): noindex, and not in the sitemap. */
export const UNLISTED = new Set(['aie-sydney/']);
export const readAbConfig = () => JSON.parse(readFileSync(ARMS_FILE, 'utf8'));
export const readArms = () => readAbConfig().weights;

/** Every file under `dir`, as '/'-separated paths relative to it. */
export function filesUnder(dir) {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter(entry => entry.isFile())
    .map(entry =>
      join(entry.parentPath, entry.name).slice(dir.length + 1).split('\\').join('/')
    );
}

/** The page paths of dist ('' for the homepage, 'tools/' for /tools/). */
export function pagePaths(files) {
  return files
    .filter(file => file === 'index.html' || file.endsWith('/index.html'))
    .map(file => file.slice(0, -'index.html'.length))
    .sort();
}
