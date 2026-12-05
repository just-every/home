// Writes the glossary page's <main> from site-copy/glossary.md, using the same line pattern as build/deck.mjs
// ("- **Term.** Definition."), so the page and the hover definitions (data/glossary.js) come from one file.
// Run: node site/glossary/make.mjs (from home-harness-concepts/). Safe to re-run.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const md = fs.readFileSync(path.join(here, '../../site-copy/glossary.md'), 'utf8');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const clean = (s) => esc(s.replace(/\s*\{RER\}/g, '')).replace(/`([^`]+)`/g, '<code>$1</code>');
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// groups: "## Name" then entry lines, until the next heading; stop at the sources table section
const groups = [];
let cur = null;
for (const line of md.split('\n')) {
  const h = line.match(/^## (.+)$/);
  if (h) { cur = /^Source names|^Marker used|^Status on this site/.test(h[1]) || h[1] === 'Intro' ? null : { name: h[1], entries: [] }; if (cur) groups.push(cur); continue; }
  const e = line.match(/^- \*\*(.+?)\.\*\* (.+)$/);
  if (e && cur) cur.entries.push({ term: e[1], def: clean(e[2]) });
}

const total = groups.reduce((n, g) => n + g.entries.length, 0);
const index = groups.map((g) => `
        <li><a class="link" href="#${slug(g.name)}">${esc(g.name)} <span class="num">${g.entries.length}</span></a></li>`).join('');
const sections = groups.map((g, i) => `
      <section class="section${i ? ' is-ruled' : ''}" id="${slug(g.name)}" tabindex="-1" data-group>
        <div class="section-head"><h2 class="h2">${esc(g.name)}</h2></div>
        <dl class="defs">${g.entries.map((e) => `
          <div class="entry" id="${slug(e.term)}" tabindex="-1" data-term="${esc(e.term)}"><dt>${esc(e.term)}</dt><dd><p class="measure">${e.def}</p></dd></div>`).join('')}
        </dl>
      </section>`).join('');

const main = `  <header class="page-head">
    <p class="eyebrow">Glossary</p>
    <h1 class="h1">Terms we use</h1>
    <p class="lede">The words this site uses, one sentence each. If one is missing, tell us.</p>
    <form class="search gloss-find" role="search" onsubmit="return false">
      <div class="field">
        <label class="sr-only" for="gloss-q">Find a term</label>
        <input id="gloss-q" type="search" placeholder="Find a term" autocomplete="off">
      </div>
    </form>
    <p class="search-status" id="gloss-status" aria-live="polite"></p>
  </header>
  <div class="gloss">
    <nav class="gloss-index" aria-label="Groups of terms">
      <p class="eyebrow">${total} terms</p>
      <ul class="small">${index}
      </ul>
    </nav>
    <div class="gloss-body">${sections}
      <p class="filter-empty measure" id="gloss-empty" hidden>No term matches that. Tell us the word and we will add it: <a class="link" href="../contact/">Contact</a>.</p>
    </div>
  </div>

  <section class="cta is-compact" aria-labelledby="close-h">
    <div>
      <h2 class="h2" id="close-h">Save your company a place.</h2>
      <p>Join the waitlist. An invite code puts you at the front of the queue.</p>
      <a class="btn btn-say" href="../waitlist/">Join the waitlist <span aria-hidden="true">→</span></a>
    </div>
    <svg class="drawing cta-art" viewBox="0 0 300 216" aria-hidden="true"><use href="../kit/draw/drawings.svg#desk"/></svg>
  </section>`;

const file = path.join(here, 'index.html');
let h = fs.readFileSync(file, 'utf8');
h = h.replace(/<main id="main"[\s\S]*?<\/main>/, () => `<main id="main" class="wrap">\n${main}\n</main>`);
h = h.replace('<body>', '<body data-focus="ink">');
h = h.replace('<div class="page" data-stub>', '<div class="page">');
if (!h.includes('href="page.css"')) {
  h = h.replace('<link rel="stylesheet" href="../kit/kit.css">', '<link rel="stylesheet" href="../kit/kit.css">\n<link rel="stylesheet" href="page.css">');
  h = h.replace('<title>Terms we use | JustEvery</title>', '<title>Terms we use | JustEvery</title>\n<meta name="description" content="The words JustEvery uses, one sentence each: Business, agent, seed, policy, restore point and the rest.">');
  h = h.replace('<script type="module" src="../kit/js/kit.js"></script>', '<script type="module" src="../kit/js/kit.js"></script>\n<script type="module" src="page.js"></script>');
}
if (!h.includes('rel="icon"')) {
  h = h.replace('</head>', '<link rel="icon" href="../kit/logo.svg" type="image/svg+xml">\n</head>');
}
fs.writeFileSync(file, h);
console.log(`glossary: ${total} terms in ${groups.length} groups`);
