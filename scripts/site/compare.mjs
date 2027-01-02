// The comparison pages: dist/compare/ and dist/compare/<slug>/, one for each entry of compare-data.mjs, with a link
// to them from each tool's page and from every footer; and dist/llms.txt, the site in one plain file for assistants
// that read a site instead of drawing it (https://llmstxt.org). Made here and not in site/, so a site:sync keeps
// them. They wear the site's own shell, as the 404 page does (not-found.mjs).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { CAUTIONS } from './cautions.mjs';
import { COMPARISONS, READ } from './compare-data.mjs';
import { block } from './not-found.mjs';
import { ARM_PAGES, DIST, ORIGIN, UNLISTED } from './paths.mjs';
import { RUN_NOW } from './run-now.mjs';

export const COMPARE = 'compare/';
const SHELL_PAGE = 'about/index.html';
const FORM = 'https://pencil-rerb7bfc8fd0634b259ce860.runeditrun.workers.dev/f/plan-request';

const COUNT = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];

export const esc = text =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const list = items => `<ul class="bullets">${items.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`;

export function shell({ depth, title, description, main }) {
  const page = readFileSync(join(DIST, SHELL_PAGE), 'utf8');
  const up = '../'.repeat(depth);
  const place = html =>
    html.replace(/(href|src)="\.\.\//g, `$1="${up}`).replace(/ aria-current="[^"]*"/g, '');
  const head = place(block(page, 'head'))
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)} | JustEvery</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(description)}">`);
  const nav = place(block(page, 'nav')).replace(
    `<a href="${up}tools/">Tools</a>`,
    `<a href="${up}tools/" aria-current="location">Tools</a>`
  );
  return `<!doctype html>
<html lang="en">
<head>
${head}
</head>
<body data-focus="ink">
<div class="page">
${nav}
<main id="main" class="wrap">
${main}
</main>
${place(block(page, 'foot'))}
</div>
<script type="module" src="${up}kit/js/kit.js"></script>
</body>
</html>
`;
}

/** What the tool would have done with the old service's own history, where the tool can show that. */
function previewSection(entry) {
  return `  <section class="section" aria-labelledby="see-h">
    <div class="section-head"><h2 class="h2" id="see-h">See it before you switch</h2><p class="lede">${esc(entry.preview)}</p></div>
    <p class="small">${esc(entry.previewLimit)}</p>${entry.look ? `
    <p style="margin-top:var(--s5);max-width:44em">${esc(entry.look)}</p>
    <p class="small" style="margin-top:var(--s3);max-width:52em">${esc(entry.lookLimit)}</p>` : ''}
  </section>

`;
}

/** A first look at the visitor's own content, where the tool has no replay of the old service's history. */
function lookSection(entry) {
  return `  <section class="section" aria-labelledby="see-h">
    <div class="section-head"><h2 class="h2" id="see-h">See it before you switch</h2><p class="lede">${esc(entry.look)}</p></div>
    <p class="small" style="max-width:52em">${esc(entry.lookLimit)}</p>
  </section>

`;
}

/** For a tool that can also work beside the old service, without a move. */
function keepSection(entry) {
  return `  <section class="section" aria-labelledby="keep-h">
    <div class="section-head"><h2 class="h2" id="keep-h">Or keep ${esc(entry.rival)}</h2><p class="lede">${esc(entry.keep)}</p></div>
    <p class="small">${esc(entry.keepLimit)}${entry.keepGuide ? ` <a class="link" href="${esc(entry.keepGuide[1])}">${esc(entry.keepGuide[0])}</a>` : ''}</p>
  </section>

`;
}

function comparisonPage(entry, tool) {
  const { rival } = entry;
  const { name } = tool;
  const rows = entry.rows
    .map(
      ([fact, theirs, ours]) =>
        `        <tr><th scope="row">${esc(fact)}</th><td data-label="${esc(rival)}">${esc(theirs)}</td><td data-label="${esc(name)}">${esc(ours)}</td></tr>`
    )
    .join('\n');
  const sources = entry.sources
    .map(([label, url]) => `<a class="link" href="${esc(url)}">${esc(label)}</a>`)
    .join(' and ');
  const main = `  <header class="page-head">
    <p class="eyebrow"><a class="link" href="../">Compare</a> / ${esc(name[0].toUpperCase() + name.slice(1))}</p>
    <h1 class="h1">${esc(name)} or ${esc(rival)}?</h1>
    <p class="lede">${esc(entry.lede)}</p>
    <div class="btn-row"><a class="btn btn-say" href="${esc(tool.demoUrl)}">Try the ${esc(name)} demo</a><a class="btn" href="${esc(tool.repoUrl)}">Code</a><a class="btn btn-quiet" href="../../${tool.slug}/">What ${esc(name)} does</a></div>
  </header>

  <section class="section" aria-labelledby="side-h">
    <div class="section-head"><h2 class="h2" id="side-h">Side by side</h2></div>
    <table class="ruled stack">
      <thead><tr><th scope="col" style="width:18%"><span class="sr-only">Fact</span></th><th scope="col" style="width:41%">${esc(rival)}</th><th scope="col">${esc(name)}</th></tr></thead>
      <tbody>
${rows}
      </tbody>
    </table>
    <p class="small" style="margin-top:var(--s5)">${esc(rival)}’s prices and limits are from ${sources}, read on ${READ}. They change, so check before you decide. ${esc(name)}’s limits are from its own documentation on the same day.</p>
  </section>

  <section class="section" aria-label="Which one fits">
    <div class="cols-2">
      <div class="card"><h2 class="h3">Stay with ${esc(rival)} if</h2>${list(entry.stay)}</div>
      <div class="card is-wash"><h2 class="h3">Look at ${esc(name)} if</h2>${list(entry.choose)}</div>
    </div>
  </section>

${entry.preview ? previewSection(entry) : entry.look ? lookSection(entry) : ''}${entry.keep ? keepSection(entry) : ''}  <section class="section" aria-labelledby="move-h">
    <div class="section-head"><h2 class="h2" id="move-h">Moving from ${esc(rival)}</h2><p class="lede">${esc(entry.proof)}</p></div>
    <div class="cols-2 is-ruled">
      <div class="feature"><h3 class="h3">What comes across</h3><p>${esc(entry.moves)}</p></div>
      <div class="feature"><h3 class="h3">What stays behind</h3><p>${esc(entry.stays)}</p></div>
    </div>
  </section>

  <section class="section" aria-labelledby="try-h">
    <div class="section-head"><h2 class="h2" id="try-h">Try it before you decide</h2></div>
    <div class="cols-2">
      <div class="card"><h3 class="h3">Run it yourself, free</h3>
        <p>One command starts ${esc(name)} on your own computer with you as the owner. You need Node.js 22 and Git.</p>
        <div class="cmd"><code>npx -y @runeditrun/rer dev just-every/run-${tool.slug}</code><button type="button" data-copy>Copy</button></div></div>
      <div class="card is-wash"><h3 class="h3">Have agents run it</h3>
        <p>With Assisted, your agent runs on your computer and sets up the tool in your Cloudflare account. Managed hosting is paused for new companies. See <a class="link" href="https://runeditrun.com/pricing">current pricing and availability</a>.</p>
        <div class="btn-row"><a class="btn btn-ink" href="${FORM}">Tell us what you need</a><a class="btn" href="../../plans/">See plans</a></div></div>
    </div>
  </section>`;
  return shell({ depth: 2, title: `${name} vs ${rival}: open source ${entry.job}`, description: entry.description, main });
}

function hubPage(entries) {
  const previewed = entries.filter(({ entry }) => entry.preview);
  const cards = entries
    .map(
      ({ entry, tool }) =>
        `    <div class="card"><h2 class="h3"><a class="link" href="${entry.slug}/">${esc(tool.name)} or ${esc(entry.rival)}?</a></h2><p>${esc(entry.lede)}</p></div>`
    )
    .join('\n');
  const main = `  <header class="page-head">
    <h1 class="h1">Our tools beside the ones you pay for</h1>
    <p class="lede">What each costs, what ours cannot do yet, and what comes with you if you move. Prices were read on ${READ}.</p>
  </header>
  <section class="section" aria-label="Comparisons"><div class="cols-2">
${cards}
  </div></section>
  <section class="section" aria-labelledby="see-h">
    <div class="section-head"><h2 class="h2" id="see-h">See it before you switch</h2><p class="lede">${COUNT[previewed.length]} of these tools can go through your old service’s history and show you, case by case, what they would have done and where the old service did better. Nobody outside hears anything while they do it.</p></div>
    <p>${previewed.map(({ entry, tool }) => `<a class="link" href="${entry.slug}/#see-h">${esc(tool.name)} beside ${esc(entry.rival)}</a>`).join(' · ')}</p>
  </section>
  <p class="section">Looking for something else? <a class="link" href="../tools/">See every tool</a> or <a class="link" href="../tools/suggest/">tell us what you use now</a>.</p>`;
  return shell({
    depth: 1,
    title: 'Compare: open source or the tool you rent',
    description: 'JustEvery’s open source tools beside Zendesk, Statuspage, Typeform, Sentry and UptimeRobot: prices, honest limits, and what moves across when you switch.',
    main,
  });
}

/** Writes the pages and links each compared tool's page to its own. Runs after the listings, before the page list. */
export function writeComparisons(tools) {
  const bySlug = new Map(tools.map(tool => [tool.slug, tool]));
  const entries = COMPARISONS.map(entry => {
    const tool = bySlug.get(entry.tool);
    if (!tool?.released) throw new Error(`compare-data.mjs: ${entry.tool} is not a released tool`);
    return { entry, tool };
  });
  const write = (page, html) => {
    if (existsSync(join(DIST, page))) throw new Error(`site/ or public/ already has ${page}`);
    mkdirSync(join(DIST, page), { recursive: true });
    writeFileSync(join(DIST, page, 'index.html'), html);
  };
  write(COMPARE, hubPage(entries));
  for (const { entry, tool } of entries) {
    write(`${COMPARE}${entry.slug}/`, comparisonPage(entry, tool));
    const path = join(DIST, tool.slug, 'index.html');
    const html = readFileSync(path, 'utf8');
    const spot = /(<h2 class="h2" id="rent-h">[^<]*<\/h2>\s*<p class="lede">[^<]*)(<\/p>)/;
    if (!spot.test(html)) throw new Error(`${tool.slug}/index.html has no "Stop renting" paragraph to link from`);
    writeFileSync(
      path,
      html.replace(spot, `$1 <a class="link" href="../${COMPARE}${entry.slug}/">Compare ${esc(tool.name)} with ${esc(entry.rival)}</a>.$2`)
    );
  }
  return entries.length;
}

/** Adds "Compare" under Tools in every footer. */
export function linkComparisons(pages) {
  const spot = /(<li><a href="([^"]*)tools\/suggest\/"[^>]*>Suggest a tool<\/a><\/li>)/;
  let linked = 0;
  for (const page of pages) {
    const path = join(DIST, page, 'index.html');
    const html = readFileSync(path, 'utf8');
    if (!spot.test(html)) continue;
    writeFileSync(path, html.replace(spot, `$1<li><a href="$2${COMPARE}">Compare</a></li>`));
    linked += 1;
  }
  return linked;
}

const decode = text =>
  text.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

/** dist/llms.txt: what JustEvery is, then each page with the description it already carries. */
export function writeLlms(pages, tools) {
  const about = page => {
    const html = readFileSync(join(DIST, page, 'index.html'), 'utf8');
    const title = decode(html.match(/<title>([^<]*)<\/title>/)[1]).replace(/ \| JustEvery$/, '');
    const text = decode(html.match(/<meta name="description" content="([^"]*)">/)?.[1] ?? '');
    const caution = CAUTIONS[page.slice(0, -1)];
    return `- [${title}](${ORIGIN}/${page})${text ? `: ${text}` : ''}${caution ? ` ${caution.label ?? 'Before you use it:'} ${caution.words}` : ''}`;
  };
  const slugs = new Map(tools.map(tool => [`${tool.slug}/`, tool]));
  const group = test => pages.filter(page => page && !page.startsWith(`${ARM_PAGES}/`) && !UNLISTED.has(page) && test(page)).map(about).join('\n');
  const text = `# JustEvery

> ${decode(readFileSync(join(DIST, 'index.html'), 'utf8').match(/<meta name="description" content="([^"]*)">/)[1])}

Every tool is open source under the MIT licence and runs on Cloudflare Workers, in your own account. Running a tool yourself is free. A Business is free while access is by invitation. Assisted uses your own agent on your computer. Managed hosting is paused for new companies. See [current pricing and availability](https://runeditrun.com/pricing). The code is at https://github.com/just-every.

## Tools out now

${group(page => slugs.get(page)?.released)}

## Comparisons

${group(page => page.startsWith(COMPARE))}

## Tools you can run yourself today, not in the plans yet

${group(page => RUN_NOW.includes(slugs.get(page)?.slug))}

## Tools coming soon

${group(page => slugs.has(page) && !slugs.get(page).released && !RUN_NOW.includes(slugs.get(page).slug))}

## About JustEvery

${group(page => !slugs.has(page) && !page.startsWith(COMPARE))}
`;
  writeFileSync(join(DIST, 'llms.txt'), text);
}
