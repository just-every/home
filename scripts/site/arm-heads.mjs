// The homepage A/B test's heads, on the finished pages (after head.mjs): every arm is served at /, so a search engine
// or link preview must read the same homepage whichever arm it gets. Each page's head is parsed into tags (title,
// meta description and robots, the canonical link, every og: and twitter: tag, each JSON-LD block, attributes in any
// order and either quote) and an arm's must equal control's exactly, with no tag twice. The arm's own name
// (<meta name="ab-arm">) is the one difference allowed.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ARM_PAGES, CONTROL, DIST } from './paths.mjs';

const ATTRIBUTE = /([^\s"'=<>/]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
const TAG = /<(title)\b[^>]*>([^]*?)<\/title>|<(meta|link)\b([^>]*)>|<script\b([^>]*)>([^]*?)<\/script>/gi;

function attributes(text) {
  const found = {};
  for (const [, name, double, single, bare] of text.matchAll(ATTRIBUTE)) {
    found[name.toLowerCase()] = double ?? single ?? bare;
  }
  return found;
}

/** A head's search- and share-facing tags, as [key, value] pairs in page order. */
export function headTags(html) {
  const head = html.match(/<head\b[^>]*>([^]*?)<\/head>/i)?.[1] ?? '';
  const tags = [];
  for (const [, title, titleText, element, elementAttributes, scriptAttributes, script] of head.matchAll(TAG)) {
    if (title) {
      tags.push(['title', titleText.trim()]);
      continue;
    }
    if (element) {
      const found = attributes(elementAttributes);
      if (element.toLowerCase() === 'link') {
        if (found.rel?.toLowerCase() === 'canonical') tags.push(['link canonical', found.href]);
        continue;
      }
      const name = found.name?.toLowerCase();
      const property = found.property?.toLowerCase();
      if (name === 'description' || name === 'robots' || name?.startsWith('twitter:')) tags.push([`meta ${name}`, found.content]);
      else if (property?.startsWith('og:')) tags.push([`meta ${property}`, found.content]);
      continue;
    }
    if (attributes(scriptAttributes).type?.toLowerCase() === 'application/ld+json') {
      tags.push(['json-ld', JSON.stringify(JSON.parse(script))]);
    }
  }
  return tags;
}

/** Fails the build when an arm's head differs from control's or repeats a tag. */
export function checkArmHeads(arms) {
  const read = id => readFileSync(join(DIST, id === CONTROL ? '' : `${ARM_PAGES}/${id}/`, 'index.html'), 'utf8');
  const problems = [];
  const heads = Object.fromEntries(Object.keys(arms).map(id => [id, headTags(read(id))]));
  for (const [id, tags] of Object.entries(heads)) {
    const seen = new Set();
    for (const [key, value] of tags) {
      const tag = key === 'json-ld' ? `${key} ${value}` : key;
      if (seen.has(tag)) problems.push(`${id}: ${key} appears twice`);
      seen.add(tag);
    }
  }
  const control = heads[CONTROL];
  for (const [id, tags] of Object.entries(heads)) {
    if (id === CONTROL) continue;
    const missing = control.filter(([key, value]) => !tags.some(([k, v]) => k === key && v === value));
    const extra = tags.filter(([key, value]) => !control.some(([k, v]) => k === key && v === value));
    for (const [key, value] of missing) problems.push(`${id}: lacks control's ${key} "${value.slice(0, 80)}"`);
    for (const [key, value] of extra) problems.push(`${id}: has ${key} "${value.slice(0, 80)}", which control does not`);
  }
  if (problems.length) {
    throw new Error(`The A/B test's arms must read as control's homepage (head as served at /):\n- ${problems.join('\n- ')}`);
  }
  return control.length;
}
