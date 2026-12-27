// Every file the built site points at must be in dist: links, images,
// posters, scripts and their imports, import maps, stylesheets and their
// url()s, and the justevery.com addresses in share cards. A missing file fails the build.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { DIST, ORIGIN } from './paths.mjs';

const HTML_REF = /\s(?:href|src|poster|data-src)="([^"]*)"/g;
const SRCSET = /\ssrcset="([^"]*)"/g;
const CSS_REF = /url\(\s*['"]?([^'")]+)['"]?\s*\)/g;
const JS_REF = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"](\.{1,2}\/[^'"]+)['"]/g;
const SKIP = /^(?:#|mailto:|tel:|data:|blob:|javascript:|https?:\/\/(?!justevery\.com\/)|\/\/)/;

function servedFile(path) {
  const clean = decodeURIComponent(path.replace(/[?#].*$/, ''));
  const file = join(DIST, clean);
  if (clean.endsWith('/')) return existsSync(join(file, 'index.html'));
  if (!existsSync(file)) return false;
  return statSync(file).isFile() || existsSync(join(file, 'index.html'));
}

function references(file, text) {
  if (file.endsWith('.html')) {
    const refs = [...text.matchAll(HTML_REF)].map(match => match[1]);
    for (const [, set] of text.matchAll(SRCSET)) {
      refs.push(...set.split(',').map(item => item.trim().split(/\s+/)[0]));
    }
    for (const [, json] of text.matchAll(/<script type="application\/json"[^>]*>([^]*?)<\/script>/g)) {
      refs.push(...[...json.matchAll(/"(\/(?:seeds|video|img)\/[^"]+)"/g)].map(m => m[1]));
    }
    for (const [, json] of text.matchAll(/<script type="importmap"[^>]*>([^]*?)<\/script>/g)) {
      // Prefix entries ("three/addons/") name folders, not files.
      const map = JSON.parse(json);
      const targets = [map.imports ?? {}, ...Object.values(map.scopes ?? {})].flatMap(Object.values);
      refs.push(...targets.filter(ref => !ref.endsWith('/')));
    }
    for (const [, style] of text.matchAll(/<style[^>]*>([^]*?)<\/style>/g)) {
      refs.push(...[...style.matchAll(CSS_REF)].map(match => match[1]));
    }
    return refs;
  }
  if (file.endsWith('.css')) return [...text.matchAll(CSS_REF)].map(match => match[1]);
  if (file.endsWith('.js')) return [...text.matchAll(JS_REF)].map(match => match[1]);
  return [];
}

// A tool's demo lives at demo.run-<tool>.com. Until 27 Dec 2026 HappyToHelp's button led to demo.happytohelp.com,
// another program's sign-in page, so a demo link to any other address fails the build.
const STRAY_DEMO = /https:\/\/demo\.(?!run-[a-z]+\.com[/"'])[^"'\s<]*/g;

/** Missing targets as "file -> reference", given the redirects' sources. */
export function checkReferences(files, redirectSources) {
  const missing = [];
  const strayDemos = [];
  for (const file of files.filter(name => /\.(html|css|js)$/.test(name))) {
    if (file.includes('/vendor/')) continue;
    const text = readFileSync(join(DIST, file), 'utf8');
    if (file.endsWith('.html')) {
      strayDemos.push(...[...text.matchAll(STRAY_DEMO)].map(match => `${file} -> ${match[0]}`));
    }
    const base = new URL(`${ORIGIN}/${file}`);
    for (const ref of references(file, text)) {
      if (!ref || SKIP.test(ref) || ref.includes('${')) continue;
      const url = new URL(ref, base);
      if (url.origin !== ORIGIN || url.pathname.startsWith('/api/')) continue;
      if (redirectSources.has(url.pathname)) continue;
      if (!servedFile(url.pathname)) missing.push(`${file} -> ${ref}`);
    }
  }
  if (strayDemos.length) {
    throw new Error(`Demo links that lead elsewhere:\n${strayDemos.join('\n')}`);
  }
  if (missing.length) {
    throw new Error(`Missing files (${missing.length}):\n${missing.slice(0, 40).join('\n')}`);
  }
}
