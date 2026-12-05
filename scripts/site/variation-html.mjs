// How `npm run ab:sync` rewrites a variation's index.html (variations.mjs):
// - its own files (css/page.css, shots/still.jpg) are linked by absolute /h/<id>/ addresses, in attributes, inline
//   styles and the import map, so the page works the same at / and at /h/<id>/; its link to itself (./, the logo)
//   becomes the homepage;
// - it takes the control page's <title>, meta description, canonical link and share tags (the build adds the same
//   canonical, Open Graph and X tags to every arm from these), so a search engine or link preview sees the same
//   homepage whichever arm it is served.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ARM_PAGES, SITE } from './paths.mjs';

const HTML_REF = /(\s(?:href|src|data-src|poster)=")([^"]*)"/g;
const SRCSET = /(\ssrcset=")([^"]*)"/g;
const STYLE = /<style[^>]*>[^]*?<\/style>/g;
const CSS_URL = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;
const IMPORT_MAP = /(<script type="importmap"[^>]*>)([^]*?)(<\/script>)/g;
const ABSOLUTE = /^(?:[#/?]|[a-z][a-z0-9+.-]*:)/i;
const TITLE = /<title>[^<]*<\/title>/;
const DESCRIPTION = /<meta name="description" content="[^"]*">/;
const SHARE = /<(?:link rel="canonical"|meta (?:property="og:|name="twitter:))[^>]*>\n?/g;

/** A page-relative address made absolute under /h/<id>/; the page's own address is the homepage. */
export function absolute(ref, id) {
  if (!ref || ABSOLUTE.test(ref)) return ref;
  const url = new URL(ref, `https://justevery.com/${ARM_PAGES}/${id}/`);
  return url.pathname === `/${ARM_PAGES}/${id}/` ? `/${url.search}${url.hash}` : `${url.pathname}${url.search}${url.hash}`;
}

/** The import map's addresses (imports and scopes) made absolute, then passed through `remap`. */
function rewriteImportMap(json, id, remap) {
  const map = JSON.parse(json);
  const fix = entries => Object.fromEntries(Object.entries(entries).map(([key, ref]) => [key, remap(absolute(ref, id))]));
  if (map.imports) map.imports = fix(map.imports);
  if (map.scopes) map.scopes = Object.fromEntries(Object.entries(map.scopes).map(([scope, entries]) => [absolute(scope, id), fix(entries)]));
  return ` ${JSON.stringify(map)} `;
}

/** The control page's head tags every arm shares. */
export function controlHead() {
  const html = readFileSync(join(SITE, 'index.html'), 'utf8');
  const title = html.match(TITLE)?.[0];
  const description = html.match(DESCRIPTION)?.[0];
  if (!title || !description) throw new Error('site/index.html (control) has no <title> or meta description');
  return { title, description, share: html.match(SHARE)?.join('') ?? '' };
}

export function rewriteHtml(html, id, head, remap = ref => ref) {
  if (!TITLE.test(html) || !DESCRIPTION.test(html)) throw new Error(`${id}/index.html has no <title> or meta description`);
  return html
    .replace(HTML_REF, (_, open, ref) => `${open}${absolute(ref, id)}"`)
    .replace(SRCSET, (_, open, set) => {
      const items = set.split(',').map(item => {
        const [ref, ...rest] = item.trim().split(/\s+/);
        return [absolute(ref, id), ...rest].join(' ');
      });
      return `${open}${items.join(', ')}"`;
    })
    .replace(STYLE, style => style.replace(CSS_URL, (_, quote, ref) => `url(${quote}${absolute(ref, id)}${quote})`))
    .replace(IMPORT_MAP, (_, open, json, close) => `${open}${rewriteImportMap(json, id, remap)}${close}`)
    .replace(SHARE, '')
    .replace(TITLE, () => head.title)
    .replace(DESCRIPTION, () => `${head.description}\n${head.share}`.trimEnd());
}
