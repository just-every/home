#!/usr/bin/env node
/**
 * npm run ab:sync: bring the homepage variations (every arm of src/ab/arms.json but control) in from the design
 * folder (AB_SOURCE, default: the harness site project's lab/round9/) as variations/<id>/, which the build serves
 * at /h/<id>/ and the Worker at / for the visitors assigned to it. Repeatable: each variations/<id>/ is replaced
 * whole. In the design folder a page links the site by /final/...; here that is the site's root. The page's own
 * addresses and its head are rewritten by variation-html.mjs (absolute /h/<id>/ addresses; control's title,
 * description and share tags). A copy of three.js at the revision the site already serves is left out for the
 * site's. The design folder's tooling and captures stay behind (check/, design/, shots/ apart from the stills the
 * page shows, notes and logs).
 *
 *   npm run ab:sync
 *   AB_SOURCE=/path/to/round npm run ab:sync
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, posix, relative, resolve, sep } from 'node:path';

import { ARM_PAGES, CONTROL, SITE, VARIATIONS, filesUnder, readArms } from './paths.mjs';
import { controlHead, rewriteHtml } from './variation-html.mjs';

const DEFAULT_SOURCE = '/Users/zemaj/www/just-every/home-harness-concepts/lab/round9';
const source = resolve(process.env.AB_SOURCE || DEFAULT_SOURCE);

const LEFT_OUT_DIRS = new Set(['check', 'design', 'shots']);
const TEXT = /\.(html|css|js|mjs|json|svg)$/;
// /final/kit/kit.css -> /kit/kit.css, "/final/" -> "/": only where an address starts.
const FINAL = /(["'`(=,\s])\/final(?:\/|(?=["'`)?#]))/g;
const SHOT = /shots\/([\w./-]+\.(?:jpe?g|png|webp|avif|svg|gif))/g;
const RELATIVE_IMPORT = /(?:\bimport|\bexport)\s*(?:[^'"();]*?\bfrom\s*)?["'](\.{1,2}\/[^"']+)["']/g;
const SITE_THREE = 'home/vendor/three';
const revision = dir => readFileSync(join(dir, 'three.core.js'), 'utf8').match(/REVISION = '([^']+)'/)?.[1];

/**
 * A copy of three.js the page vendors at the revision the site already serves (/home/vendor/three/): left out, and
 * the page's import map pointed at the site's. Returns the import-map remap and the folders left out.
 */
function shareThree(to, id) {
  const site = revision(join(SITE, SITE_THREE));
  const copies = filesUnder(to)
    .filter(file => file.endsWith('vendor/three/three.module.js'))
    .map(file => posix.dirname(file))
    .filter(dir => existsSync(join(to, dir, 'three.core.js')) && revision(join(to, dir)) === site);
  for (const dir of copies) {
    rmSync(join(to, dir), { recursive: true });
    if (!readdirSync(join(to, posix.dirname(dir))).length) rmSync(join(to, posix.dirname(dir)), { recursive: true });
  }
  const shared = new Set(copies.map(dir => `/${ARM_PAGES}/${id}/${dir}/three.module.js`));
  return { copies, remap: ref => (shared.has(ref) ? `/${SITE_THREE}/three.module.js` : ref) };
}

/** A left-out three.js copy must have had no use but the import map. */
function checkLeftOut(to, id, copies) {
  for (const file of filesUnder(to).filter(name => TEXT.test(name))) {
    const text = readFileSync(join(to, file), 'utf8');
    for (const dir of copies) {
      const imports = [...text.matchAll(RELATIVE_IMPORT)].map(([, spec]) => posix.join(posix.dirname(file), spec));
      if (text.includes(`/${ARM_PAGES}/${id}/${dir}/`) || imports.some(path => path.startsWith(`${dir}/`))) {
        throw new Error(`${id}/${file} uses ${dir}/ directly; only an import map entry can be pointed at the site's three.js`);
      }
    }
  }
}

function bringIn(id, head) {
  const from = join(source, id);
  const to = join(VARIATIONS, id);
  cpSync(from, to, {
    recursive: true,
    filter: path => {
      const rel = relative(from, path).split(sep);
      const name = basename(path);
      if (!rel[0]) return true;
      if (rel.length === 1 && LEFT_OUT_DIRS.has(rel[0])) return false;
      return !/^[._]/.test(name) && !/\.(md|log)$/.test(name);
    },
  });

  const { copies, remap } = shareThree(to, id);
  const shots = new Set();
  for (const file of filesUnder(to).filter(name => TEXT.test(name))) {
    const path = join(to, file);
    const text = readFileSync(path, 'utf8');
    let next = text.replace(FINAL, '$1/');
    if (file === 'index.html') next = rewriteHtml(next, id, head, remap);
    for (const [, shot] of next.matchAll(SHOT)) shots.add(shot);
    const left = next.match(FINAL);
    if (left) throw new Error(`${id}/${file} still links /final/ after the rewrite: ${left[0]}`);
    if (next !== text) writeFileSync(path, next);
  }
  checkLeftOut(to, id, copies);
  for (const shot of shots) {
    const file = join(from, 'shots', shot);
    if (!existsSync(file)) continue; // a missing still is reported by the build's reference check
    mkdirSync(dirname(join(to, 'shots', shot)), { recursive: true });
    cpSync(file, join(to, 'shots', shot));
  }
  return { id, files: filesUnder(to).length, shots: shots.size, three: copies.length };
}

const ids = Object.keys(readArms()).filter(id => id !== CONTROL);
const missing = ids.filter(id => !existsSync(join(source, id, 'index.html')));
if (missing.length) throw new Error(`${source} has no page for: ${missing.join(', ')}`);
// Whole: an arm taken out of src/ab/arms.json loses its page too.
rmSync(VARIATIONS, { recursive: true, force: true });
mkdirSync(VARIATIONS, { recursive: true });
const head = controlHead();
const results = ids.map(id => bringIn(id, head));
console.log(
  [
    `variations/ from ${source}:`,
    ...results.map(
      ({ id, files, shots, three }) =>
        `  ${id}: ${files} files (${shots} stills${three ? `, its copy of three.js left out for the site's` : ''})`
    ),
  ].join('\n')
);
