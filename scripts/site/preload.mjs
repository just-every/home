// What a page tells the browser to fetch early, and what it leaves until the page has loaded.
// - modulepreload for the static import graph of every module script a page loads, so the second and third levels
//   of imports are requested with the first instead of one after another;
// - the homepage scene (home/main.js, one bundle) starts after the page's load event, not at parse time. Measured on
//   the built site (headless Chrome, 4x CPU, slow 4G): the headline is the first and largest paint (about 0.85 s)
//   either way, and the scene then starts about 0.4 s later than it would at parse time (3.4 s against 3.0 s; on a
//   fast connection the load event is a few hundred ms). What it buys is the lab: Lighthouse's simulated mobile
//   run counts a script requested at parse time as on the path to the first paint (FCP 3.0 s, perf 68 with the
//   scene at parse time; 1.8 s and 79 with it after load).
import { existsSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';

import { DIST } from './paths.mjs';

const SCENE_SCRIPT = '<script type="module" src="home/main.js"></script>';
const SCENE_ENTRY = 'home/main.js';
const SCENE_AFTER_LOAD =
  '<script type="module">const go = () => import("./home/main.js"); document.readyState === "complete" ? go() : addEventListener("load", go);</script>';
const MODULE_SCRIPT = /<script type="module" src="([^"]+)"/g;
const IMPORT = /(?:\bimport|\bexport)\s*(?:[^'"();]*?\bfrom\s*)?["'](\.{1,2}\/[^"']+)["']/g;

/** The site-absolute paths of `file` and everything it imports statically, `file` first. */
function graph(file, seen = new Set()) {
  if (seen.has(file) || !existsSync(join(DIST, file))) return seen;
  seen.add(file);
  const source = readFileSync(join(DIST, file), 'utf8');
  for (const [, spec] of source.matchAll(IMPORT)) {
    graph(posix.join(posix.dirname(file), spec), seen);
  }
  return seen;
}

/** The scripts a page's <body> loads as modules, as site-absolute paths. */
function moduleScripts(html, page) {
  return [...html.matchAll(MODULE_SCRIPT)]
    .map(match => match[1])
    .filter(src => !/^(?:https?:)?\/\//.test(src))
    .map(src => posix.normalize(src.startsWith('/') ? src.slice(1) : posix.join(page, src)));
}

/** The homepage with its scene started after load (every other page unchanged). */
export function deferScene(html, page) {
  if (page !== '') return html;
  if (!html.includes(SCENE_SCRIPT)) throw new Error(`the homepage no longer has ${SCENE_SCRIPT}`);
  return html.replace(SCENE_SCRIPT, SCENE_AFTER_LOAD);
}

/** The modulepreload links for a page (not for the scene, which waits for the load event). */
export function preloads(html, page) {
  const files = new Set();
  for (const script of moduleScripts(html, page)) if (script !== SCENE_ENTRY) graph(script, files);
  return [...files].map(file => `<link rel="modulepreload" href="/${file}">`);
}
