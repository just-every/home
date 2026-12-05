#!/usr/bin/env node
/**
 * npm run site:sync: replace site/ with the static site as it is served,
 * copied from SITE_SOURCE (default: the final/ folder of the harness site
 * project). Repeatable: site/ is removed and copied whole each time, so a page
 * deleted at the source disappears here too. The source's tooling and notes
 * stay behind (build/, any src/ or shots/ folder, *.md, names starting with . or _,
 * the kit specimen); everything else is copied byte for byte. `npm run build:cloudflare` does the rest.
 *
 *   npm run site:sync
 *   SITE_SOURCE=/path/to/final npm run site:sync
 */
import { cpSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { basename, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_SOURCE =
  '/Users/zemaj/www/just-every/home-harness-concepts/final';
const source = resolve(process.env.SITE_SOURCE || DEFAULT_SOURCE);
const target = fileURLToPath(new URL('../../site/', import.meta.url));

/** Source paths (relative, '/'-separated) that are tooling, not the site. */
const LEFT_OUT = new Set(['build', 'kit/specimen.html']);

function servedFile(path) {
  const rel = relative(source, path).split(sep).join('/');
  if (!rel) return true;
  const name = basename(path);
  return (
    !/^[._]/.test(name) &&
    !name.endsWith('.md') &&
    name !== 'src' &&
    name !== 'shots' &&
    !LEFT_OUT.has(rel)
  );
}

for (const required of ['index.html', 'tools/index.html', 'kit/kit.css']) {
  if (!existsSync(join(source, required))) {
    throw new Error(`${source} is not the site: ${required} is missing`);
  }
}

rmSync(target, { recursive: true, force: true });
cpSync(source, target, { recursive: true, filter: servedFile });

const count = dir =>
  readdirSync(dir, { withFileTypes: true, recursive: true }).filter(entry =>
    entry.isFile()
  );
const files = count(target);
const pages = files.filter(entry => entry.name === 'index.html').length;
console.log(
  `site/ synced from ${source}: ${files.length} files, ${pages} pages`
);
