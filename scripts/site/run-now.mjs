// Tools the site lists as coming soon that already have a public release: anyone can run them on their own
// computer with one command, though they are not in the plans yet. Their pages, directory cards and the lists of
// coming tools say so. Made here and not in site/, so a site:sync keeps it. Moving a tool to the released ones is a
// separate decision (src/data/upcoming.ts); it then leaves this list, or the build stops. Auth stays out by the
// owner's intent, and Crank because its new installations are on hold.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { CAUTIONS } from './cautions.mjs';
import { DIST } from './paths.mjs';

export const RUN_NOW = [
  'blotter', 'evidence', 'inkwell', 'mallet', 'pane', 'placemat',
  'platter', 'plinth', 'satchel', 'stall', 'strap', 'vane',
];

const SOON = '<span class="tag-soon">Coming soon</span>';
const NOW = '<span class="tag">Run it yourself</span>';
const NUMBERS = { 11: 'Eleven', 12: 'Twelve', 13: 'Thirteen', 14: 'Fourteen' };

/** Edits a file of dist/ with [what to find, what to put there, how often it is there]; throws when it is not. */
function edit(file, changes) {
  const path = join(DIST, file);
  let html = readFileSync(path, 'utf8');
  for (const [from, to, times = 1] of changes) {
    const found = html.split(from).length - 1;
    if (found !== times) throw new Error(`${file}: expected ${times} of "${from}", found ${found}`);
    html = html.replaceAll(from, () => to);
  }
  writeFileSync(path, html);
}

const runSection = name => `<section class="section" id="run" aria-labelledby="run-h">
    <div class="section-head">
      <h2 class="h2" id="run-h">Run ${name} yourself</h2>
      <p class="lede">The first release is out, free and open source under the MIT licence.</p>
    </div>
    <div class="card">
      <p>One command clones ${name}, installs it and starts it on your computer with you as the owner. You need Node.js 22 and Git, on macOS, Linux or Windows with WSL2.</p>
      <div class="cmd"><code>npx -y @runeditrun/rer dev just-every/run-SLUG</code><button type="button" data-copy>Copy</button></div>
    </div>
  </section>

  `;

function toolPage({ slug, name }) {
  const file = `${slug}/index.html`;
  const html = readFileSync(join(DIST, file), 'utf8');
  const ask = `<a class="btn btn-say" href="../tools/suggest/?q=${name}">Ask for it</a>`;
  const [, olds] = html.match(new RegExp(`<p class="lede">${name} is coming to replace ([^<]+?)\\. Your agents will run it`)) ?? [];
  if (!olds) throw new Error(`${file}: no line on what ${name} replaces`);
  edit(file, [
    [SOON, NOW, 2],
    [
      `<p class="lede">Try the demo today. Ask for it, and we'll tell you when it's out.</p>`,
      `<p class="lede">Run it on your own computer today, free, with one command. It is not in our plans yet: ask for it if you want agents to run it for you.</p>`,
    ],
    [ask, `<a class="btn btn-say" href="#run">Run it yourself</a><a class="btn" href="../tools/suggest/?q=${name}">Ask for it</a>`],
    [
      `${name} is coming to replace ${olds}. Your agents will run it in your own Cloudflare account, and every line of it is yours to change.`,
      `${name} is an open-source alternative to ${olds}. It runs in your own Cloudflare account, and every line of it is yours to change.`,
    ],
    ['<section class="section" aria-labelledby="more-h">', `${runSection(name).replace('SLUG', slug)}<section class="section" aria-labelledby="more-h">`],
  ]);
  const path = join(DIST, file);
  const next = readFileSync(path, 'utf8');
  const described = next.replace(/(<meta name="description" content="[^"]*) Ask for it\.">/, '$1 Run it yourself with one command.">');
  if (described === next) throw new Error(`${file}: its description no longer ends with "Ask for it."`);
  writeFileSync(path, described);
}

/** The open-source page counts and offers every tool anyone can run, whether or not it is in the plans. */
function openSourcePage(now, released) {
  const file = 'open-source/index.html';
  const html = readFileSync(join(DIST, file), 'utf8');
  const [list, inside] = html.match(/<select id="run-tool"[^>]*>([\s\S]*?)<\/select>/) ?? [];
  const options = inside?.match(/<option [^>]*>[^<]+<\/option>/g) ?? [];
  if (options.length !== released) throw new Error(`${file}: expected ${released} tools to choose, found ${options.length}`);
  const added = now.map(({ slug, name, fn, colors, markUrl }) => {
    const mark = new URL(markUrl).pathname;
    const does = fn[0].toUpperCase() + fn.slice(1);
    return `<option value="${slug}" data-fn="${does}" data-accent="${colors.accent}" data-pastel="${colors.pastel}" data-mark="${mark}">${name}</option>`;
  });
  const nameOf = option => option.match(/>([^<]+)</)[1];
  const noted = option => {
    const caution = CAUTIONS[option.match(/value="([^"]+)"/)[1]];
    return caution ? option.replace('<option ', () => `<option data-note="${caution.words}" `) : option;
  };
  const all = [...options, ...added].map(noted).sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'en'));
  // Back can restore the select after the module runs, without a change event. Keep the choice
  // with this history entry so it is already correct while the rest of the page is loading.
  edit('open-source/page.js', [
    ['`../marks/${select.value}.svg`', 'option.dataset.mark ?? `../marks/${select.value}.svg`'],
    ['function syncTool() {', `let rendered;
function syncTool() {
  if (rendered === select.value) return;
  rendered = select.value;
  code.closest('.cmd').querySelector('[data-copy]').textContent = 'Copy';
  const note = document.getElementById('run-note');
  note.textContent = select.selectedOptions[0].dataset.note ?? '';
  note.hidden = !note.textContent;`],
    ["select.addEventListener('change', syncTool);", `const saved = history.state?.runTool;
if ([...select.options].some(option => option.value === saved)) select.value = saved;
select.addEventListener('change', () => {
  syncTool();
  history.replaceState({ ...history.state, runTool: select.value }, '');
});
card.addEventListener('click', syncTool, true);
window.addEventListener('pageshow', () => requestAnimationFrame(syncTool));`],
  ]);
  // Run the generated picker before the shared Copy handler without waiting for another download.
  const kit = '<script type="module" src="../kit/js/kit.js"></script>';
  const picker = readFileSync(join(DIST, 'open-source/page.js'), 'utf8');
  edit(file, [
    [`${kit}\n<script type="module" src="page.js"></script>`, `<script type="module">${picker}</script>\n${kit}`],
    ['<div class="cmd"><code id="run-cmd">', '<p id="run-note" role="status" hidden></p>\n        <div class="cmd"><code id="run-cmd">'],
    ['<code id="run-cmd">', '<code id="run-cmd" style="white-space:pre-wrap;overflow-wrap:anywhere;text-wrap:balance">'],
    [list, list.replace(inside, () => all.join(''))],
    [`<span class="numeral-n">${released}</span>`, `<span class="numeral-n">${all.length}</span>`],
    [
      'Open-source tools out now, every one under the MIT licence.',
      'Open-source tools you can run today, every one under the MIT licence.',
    ],
  ]);
}

/** Says on every page that lists them that these tools can be run today. */
export function markRunNow(tools) {
  const upcoming = tools.filter(tool => !tool.released);
  const now = upcoming.filter(tool => RUN_NOW.includes(tool.slug));
  if (now.length !== RUN_NOW.length) {
    throw new Error('run-now.mjs lists a tool that is released or gone from the site: take it out of RUN_NOW');
  }
  now.forEach(toolPage);
  openSourcePage(now, tools.length - upcoming.length);
  const count = NUMBERS[now.length];
  const all = NUMBERS[upcoming.length];
  if (!count || !all) throw new Error('run-now.mjs: write the new number of tools in words');

  const directory = join(DIST, 'tools/index.html');
  let html = readFileSync(directory, 'utf8');
  for (const { slug } of now) {
    const start = html.indexOf(`<li class="tool-card is-soon" data-slug="${slug}"`);
    const tag = html.indexOf(SOON, start);
    if (start < 0 || tag < 0 || tag > html.indexOf('</li>', start)) throw new Error(`tools/index.html: no coming-soon card of ${slug}`);
    html = html.slice(0, tag) + NOW + html.slice(tag + SOON.length);
  }
  writeFileSync(directory, html);
  edit('tools/index.html', [
    [
      `${all.toLowerCase()} more are coming soon.<!-- /build:counts -->`,
      `${all.toLowerCase()} more are coming soon. ${count} of those already run on your own computer with one command.<!-- /build:counts -->`,
    ],
  ]);
  edit('tools/suggest/index.html', [
    [
      `${all} more tools are on the way, and each has a demo you can try today. Ask for the one you want first.`,
      `${all} more tools are on the way, and each has a demo you can try today. ${count} already run on your own computer: the command is on the tool's page. Ask for the one you want in our plans first.`,
    ],
  ]);
  edit('register/index.html', [
    [
      `${all} more tools on the way. Each has its own page, where you can ask for it.`,
      `${all} more tools on the way. ${count} can already be run on your own computer: each has its own page, with the command.`,
    ],
  ]);
  return now.length;
}
