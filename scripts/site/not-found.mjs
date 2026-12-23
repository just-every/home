// dist/404.html: Cloudflare answers any address with no file with it, status
// 404. It wears the site's own shell (head, nav, footer), taken from a
// top-level page of the synced site, with its links made absolute because
// the page answers at any depth (/a/b/c).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DIST } from './paths.mjs';

const SHELL_PAGE = 'about/index.html';

const MAIN = `<main id="main" class="wrap">
  <header class="page-head">
    <h1 class="h1">This page is not here.</h1>
    <p class="lede">The address may be mistyped, or the page may have moved when the site changed. Every tool and page is a click from here.</p>
  </header>
  <p class="btn-row section">
    <a class="btn btn-say" href="/">Home</a>
    <a class="btn" href="/tools/">Every tool</a>
    <a class="btn" href="/how-it-works/">How it works</a>
    <a class="btn btn-quiet" href="/contact/">Contact</a>
  </p>
</main>`;

export function block(html, name) {
  const found = html.match(new RegExp(`<!-- shell:${name} -->[^]*?<!-- /shell:${name} -->`));
  if (!found) throw new Error(`the page has no shell:${name} block`);
  return found[0];
}

export function writeNotFound() {
  const page = readFileSync(join(DIST, SHELL_PAGE), 'utf8');
  const absolute = text => text.replace(/(href|src)="\.\.\//g, '$1="/');
  const head = absolute(block(page, 'head'))
    .replace(/<title>[^<]*<\/title>/, '<title>Page not found | JustEvery</title>')
    .replace(/<meta name="description"[^>]*>\n?/, '<meta name="robots" content="noindex">\n');
  const nav = absolute(block(page, 'nav')).replace(/ aria-current="[^"]*"/g, '');
  const foot = absolute(block(page, 'foot')).replace(/ aria-current="[^"]*"/g, '');
  const html = `<!doctype html>
<html lang="en">
<head>
${head}
</head>
<body data-focus="ink">
<div class="page">
${nav}
${MAIN}
${foot}
</div>
<script type="module" src="/kit/js/kit.js"></script>
<script type="module" src="/js/usage.js"></script>
</body>
</html>
`;
  writeFileSync(join(DIST, '404.html'), html);
}
