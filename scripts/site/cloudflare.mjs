// /cloudflare-workers/: every tool anyone can run today, with the Cloudflare services its own published configuration
// declares; and one line on each of those tools' pages saying that it can be self-hosted there. People looking for
// software for their Cloudflare account search with these words, and no tool page used them. Made here and not in
// site/, so a site:sync keeps it. SERVICES comes from each repository's wrangler file (Dial and Mango: deploy/
// wrangler.template.toml) on READ; what is said about plans comes from Cloudflare's pages and the tools' own docs.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { esc, shell } from './compare.mjs';
import { DIST } from './paths.mjs';
import { RUN_NOW } from './run-now.mjs';

export const WORKERS = 'cloudflare-workers/';
const READ = '24 December 2026';

const LABELS = { d1: 'D1', r2: 'R2', queues: 'Queues', do: 'Durable Objects', cron: 'Cron Triggers' };

const SERVICES = {
  balm: 'd1 cron',
  beam: 'd1 r2 cron',
  blotter: 'd1 cron',
  buoy: 'd1 cron',
  cabin: 'd1 cron',
  chest: 'd1 r2 cron',
  coaster: 'd1 r2 cron',
  coffer: 'd1 r2 cron',
  cradle: 'd1 r2 queues do cron',
  dial: 'd1 r2 queues do cron',
  easel: 'd1 cron',
  evidence: 'd1 r2 cron',
  gasket: 'd1 cron',
  gauge: 'd1 cron',
  glove: 'd1 do cron',
  happytohelp: 'd1 r2 queues do cron',
  inkwell: 'd1 cron',
  lamp: 'd1 r2 queues do cron',
  lanyard: 'd1 r2 cron',
  larder: 'd1 cron',
  locket: 'd1 cron',
  lodge: 'd1 cron',
  mallet: 'd1 r2 cron',
  mango: 'd1 r2 queues cron',
  nectar: 'd1 cron',
  nook: 'd1 r2 do',
  oncall: 'd1 do cron',
  orbit: 'd1 cron',
  pane: 'd1 do cron',
  pantry: 'd1 r2 cron',
  pencil: 'd1 r2 cron',
  penny: 'd1 r2 queues cron',
  pier: 'd1 cron',
  placemat: 'd1 cron',
  platter: 'd1 cron',
  plinth: 'd1 cron',
  purse: 'd1 r2 cron',
  satchel: 'd1 r2 cron',
  slate: 'd1 r2 queues do cron',
  spool: 'd1 do cron',
  stall: 'd1 cron',
  strap: 'd1 cron',
  terrace: 'd1 cron',
  uptime: 'd1 queues do cron',
  vane: 'd1 cron',
  vector: 'd1 r2 do cron',
  willow: 'd1 r2 cron',
};

const sentence = items =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
const services = slug => SERVICES[slug].split(' ').map(key => LABELS[key]);

function page(tools) {
  const rows = tools
    .map(
      tool =>
        `        <tr><th scope="row"><a class="link" href="../${tool.slug}/">${esc(tool.name)}</a></th><td data-label="What it does">${esc(tool.oneLine)}</td><td data-label="Instead of">${esc(sentence(tool.replaces))}</td><td data-label="Uses">${esc(services(tool.slug).join(', '))}</td></tr>`
    )
    .join('\n');
  const main = `  <header class="page-head">
    <h1 class="h1">Open source business software for Cloudflare Workers</h1>
    <p class="lede">${tools.length} tools you can self-host in your own Cloudflare account: a support desk, a status page, uptime checks, error tracking, forms, newsletters and more. Each is a Worker with a D1 database, so there is no server or container to look after.</p>
    <div class="btn-row"><a class="btn btn-say" href="#tools">See the tools</a><a class="btn" href="https://github.com/just-every">Code</a></div>
  </header>

  <section class="section" aria-labelledby="run-h">
    <div class="section-head"><h2 class="h2" id="run-h">Try one on your computer first</h2><p class="lede">One command clones a tool, installs it and starts it with you as the owner. It needs Node.js 22 and Git, and no Cloudflare account.</p></div>
    <div class="cmd"><code>npx -y @runeditrun/rer dev just-every/run-uptime</code><button type="button" data-copy>Copy</button></div>
    <p class="small" style="margin-top:var(--s4)">Put another tool’s name after <code>run-</code>. To put it on your own account, follow the deploy guide in that tool’s repository. Run Edit Run, which makes the command, <a class="link" href="https://runeditrun.com/projects/">lists each tool’s requirements and current release</a>, for example <a class="link" href="https://runeditrun.com/projects/lamp">Lamp</a>, <a class="link" href="https://runeditrun.com/projects/uptime">Uptime</a> and <a class="link" href="https://runeditrun.com/projects/happytohelp">HappyToHelp</a>.</p>
  </section>

  <section class="section" id="tools" aria-labelledby="tools-h">
    <div class="section-head"><h2 class="h2" id="tools-h">What each one runs on</h2><p class="lede">Read from each tool’s own published configuration on ${READ}. All of them are under the MIT licence.</p></div>
    <table class="ruled stack">
      <thead><tr><th scope="col" style="width:14%">Tool</th><th scope="col" style="width:36%">What it does</th><th scope="col" style="width:26%">Instead of</th><th scope="col">Uses, besides Workers</th></tr></thead>
      <tbody>
${rows}
      </tbody>
    </table>
  </section>

  <section class="section" aria-labelledby="plan-h">
    <div class="section-head"><h2 class="h2" id="plan-h">Free plan or paid?</h2><p class="lede">The software costs nothing. Cloudflare bills you for running it, and its free plan now includes D1, R2, Queues and Durable Objects within limits.</p></div>
    <div class="cols-2 is-ruled">
      <div class="feature"><h3 class="h3">Where the free plan can be enough</h3><p>Lamp’s guide says the free plan has everything it uses. Vane’s says the free plan suits a trial or a small site. Uptime checking twelve addresses every minute uses about 8,640 of the 10,000 queue operations the free plan allows in a day.</p></div>
      <div class="feature"><h3 class="h3">Where to expect US$5 a month</h3><p>Workers Paid starts at US$5 a month for your whole account, not for each tool. The guides of HappyToHelp, Dial and Pencil ask for it. The free allowance is shared, so running several tools can use it up.</p></div>
    </div>
    <p class="small" style="margin-top:var(--s5)">Cloudflare’s <a class="link" href="https://developers.cloudflare.com/workers/platform/pricing/">Workers prices</a> and <a class="link" href="https://developers.cloudflare.com/queues/platform/pricing/">Queues prices</a> were read on ${READ}. They change, so check before you decide. Email goes through a provider you choose.</p>
  </section>

  <section class="section" aria-labelledby="agents-h">
    <div class="section-head"><h2 class="h2" id="agents-h">Rather not run it yourself?</h2><p class="lede">With Assisted, your agent runs on your computer and sets up the tool in your Cloudflare account. Managed hosting is paused for new companies.</p></div>
    <div class="btn-row"><a class="btn btn-ink" href="../plans/">See plans</a><a class="btn" href="../compare/">Compare with what you use now</a></div>
  </section>`;
  return shell({
    depth: 1,
    title: 'Open source business apps for Cloudflare Workers',
    description: `${tools.length} open source business tools you can self-host on Cloudflare Workers and D1: support desk, status page, uptime, error tracking, forms and more. MIT licence.`,
    main,
  });
}

/** Writes the page and the line on each tool's page. Runs after the comparisons and before the page list. */
export function writeWorkers(all) {
  const tools = all.filter(tool => tool.released || RUN_NOW.includes(tool.slug));
  const missing = tools.filter(tool => !SERVICES[tool.slug]).map(tool => tool.slug);
  if (missing.length || Object.keys(SERVICES).length !== tools.length) {
    throw new Error(`cloudflare.mjs: SERVICES does not match the tools anyone can run (${missing.join(', ') || 'one too many'})`);
  }
  if (existsSync(join(DIST, WORKERS))) throw new Error(`site/ or public/ already has ${WORKERS}`);
  mkdirSync(join(DIST, WORKERS), { recursive: true });
  writeFileSync(join(DIST, WORKERS, 'index.html'), page(tools));
  for (const { slug, name } of tools) {
    const path = join(DIST, slug, 'index.html');
    const html = readFileSync(path, 'utf8');
    const spot = /(<h2 class="h2" id="rent-h">[^<]*<\/h2>\s*<p class="lede">.*?)(<\/p>)/;
    if (!spot.test(html)) throw new Error(`${slug}/index.html has no "Stop renting" paragraph to add to`);
    const line = ` You can self-host ${esc(name)} on <a class="link" href="../${WORKERS}">Cloudflare Workers</a>, with ${esc(sentence(services(slug)))}.`;
    writeFileSync(path, html.replace(spot, (_, before, end) => before + line + end));
  }
  return tools.length;
}

/** Adds the page under Tools in every footer, after "Compare". */
export function linkWorkers(pages) {
  const spot = /(<li><a href="([^"]*)compare\/">Compare<\/a><\/li>)/;
  let linked = 0;
  for (const name of pages) {
    const path = join(DIST, name, 'index.html');
    const html = readFileSync(path, 'utf8');
    if (!spot.test(html)) continue;
    writeFileSync(path, html.replace(spot, `$1<li><a href="$2${WORKERS}">On Cloudflare Workers</a></li>`));
    linked += 1;
  }
  return linked;
}
