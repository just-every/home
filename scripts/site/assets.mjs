// What the browser downloads, made smaller and flatter, in dist/ only (site/ stays byte-identical to the source):
// - every stylesheet is minified, and the kit's @import chain (kit.css pulls in twenty files, a second round of
//   render-blocking requests) is flattened into the one file the page links;
// - the homepage scene (home/main.js and its forty modules and three.js) is bundled into home/main.js, with the
//   parts of three.js it never uses dropped: one request instead of a waterfall of forty, a fraction of the bytes;
// - every other script is minified module by module (no bundling: their import graphs stay as authored).
// Nothing is renamed, so every address the pages use still works. A file that is inlined and has no other use is
// removed; one a page still loads (the A/B test's arm pages link some of the kit's stylesheets one by one, point
// three at home/vendor/ and import home/district-data.js) stays, minified, with what it imports.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative } from 'node:path';

import { build, transformSync } from 'esbuild';

import { DIST, ROOT, filesUnder } from './paths.mjs';

const SCENE = 'home/main.js';
const SCENE_THREE = 'home/vendor/three/three.module.js';
const ASSET_URL = ['*.svg', '*.woff2', '*.jpg', '*.png', '*.webp'];
const DATA_URL = /url\(\s*['"]?data:/;
const ABSOLUTE_REF = /["'`(]\/([^"'`)?#\s]+)/g;
const RELATIVE_IMPORT = /(?:\bimport|\bexport)\s*(?:[^'"();]*?\bfrom\s*)?["'](\.{1,2}\/[^"']+)["']/g;

/** Flattens a stylesheet's @imports and minifies it. Returns the files it inlined. */
async function bundleStylesheet(file) {
  const entry = join(DIST, file);
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    minify: true,
    write: false,
    metafile: true,
    absWorkingDir: ROOT,
    external: ASSET_URL,
    logLevel: 'error',
  });
  const inlined = Object.keys(result.metafile.inputs)
    .map(path => join(ROOT, path))
    .filter(path => path !== entry);
  // url()s are kept as written, so an inlined file from another folder must not carry any relative ones.
  for (const path of inlined) {
    if (dirname(path) === dirname(entry)) continue;
    const css = readFileSync(path, 'utf8');
    const refs = [...css.matchAll(/url\(\s*['"]?([^'")]+)/g)].map(match => match[1]);
    if (refs.some(ref => !ref.startsWith('data:') && !DATA_URL.test(ref))) {
      throw new Error(`${relative(DIST, path)} is imported from another folder and has a relative url()`);
    }
  }
  writeFileSync(entry, result.outputFiles[0].text);
  return inlined.map(path => relative(DIST, path).split('\\').join('/'));
}

async function bundleScene() {
  const entry = join(DIST, SCENE);
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    minify: true,
    format: 'esm',
    target: 'es2022',
    write: false,
    metafile: true,
    absWorkingDir: ROOT,
    alias: { three: join(DIST, SCENE_THREE) },
    legalComments: 'eof',
    logLevel: 'error',
  });
  writeFileSync(entry, result.outputFiles[0].text);
  return Object.keys(result.metafile.inputs)
    .map(path => relative(DIST, join(ROOT, path)).split('\\').join('/'))
    .filter(path => path !== SCENE);
}

/**
 * The inlined files a page or script still points at by address (a link to one of the kit's stylesheets, an import
 * map or import of a scene module), and the modules those import.
 */
function stillUsed(inlined, files) {
  const used = new Set();
  for (const file of files) {
    if (inlined.has(file) || file === SCENE || !/\.(html|js)$/.test(file)) continue;
    for (const [, ref] of readFileSync(join(DIST, file), 'utf8').matchAll(ABSOLUTE_REF)) {
      if (inlined.has(ref)) used.add(ref);
    }
  }
  for (const file of used) {
    for (const [, spec] of readFileSync(join(DIST, file), 'utf8').matchAll(RELATIVE_IMPORT)) {
      const target = posix.join(posix.dirname(file), spec);
      if (inlined.has(target)) used.add(target);
    }
  }
  return used;
}

export async function optimiseAssets() {
  const files = filesUnder(DIST);
  const gone = new Set();
  const stats = { css: 0, js: 0 };

  const inlined = new Set();
  for (const file of files.filter(name => name.endsWith('.css'))) {
    for (const path of await bundleStylesheet(file)) inlined.add(path);
    stats.css += 1;
  }
  for (const path of await bundleScene()) inlined.add(path);
  const kept = stillUsed(inlined, files);
  for (const path of inlined) if (!kept.has(path)) gone.add(path);

  for (const file of files.filter(name => name.endsWith('.js') && name !== SCENE && !gone.has(name))) {
    const path = join(DIST, file);
    writeFileSync(path, transformSync(readFileSync(path, 'utf8'), { minify: true, legalComments: 'none', target: 'es2022' }).code);
    stats.js += 1;
  }

  for (const file of gone) rmSync(join(DIST, file), { force: true });
  return { ...stats, removed: gone.size, kept: kept.size };
}
