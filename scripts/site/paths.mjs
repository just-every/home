// Where the site build reads and writes, and the address it is served at.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const SITE = join(ROOT, 'site');
export const PUBLIC = join(ROOT, 'public');
export const DIST = join(ROOT, 'dist');
export const ORIGIN = 'https://justevery.com';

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
