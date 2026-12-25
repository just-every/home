// Nearly every page closes with one button, the waitlist, though anyone can run most of the tools on their own computer
// today. Beside that button, a second one goes to the command: on a tool's own page to that tool's, elsewhere to the
// open-source page, where every tool can be chosen. The waitlist page says it under its form, where it stays when the
// answer replaces the form. Made here and not in site/, so a site:sync keeps it. The homepages are left alone: they are
// being tested against each other.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DIST } from './paths.mjs';
import { RUN_NOW } from './run-now.mjs';

const CLOSE = /<section class="cta( is-compact)?"[\s\S]*?<\/section>/g;
const JOIN = /<a class="btn btn-say" href="((?:\.\.\/)+)waitlist\/">Join the waitlist <span aria-hidden="true">→<\/span><\/a>/;
const COMMAND = 'rer dev just-every/run-';

/** The id on a tool's page nearest above its own command. */
function ownCommand(html, slug) {
  const at = html.indexOf(`${COMMAND}${slug}<`);
  if (at < 0) return null;
  const id = [...html.slice(0, at).matchAll(/\sid="(keep-h|run)"/g)].at(-1)?.[1];
  if (!id) throw new Error(`${slug}/index.html shows its command under neither #keep-h nor #run`);
  return id;
}

/** Adds the second way in to every closing panel and to the waitlist page; answers how many pages say it. */
export function offerToday(pages, tools) {
  const tool = new Map(tools.map(({ slug, name }) => [`${slug}/`, { slug, name }]));
  const canRun = tools.filter(({ released, slug }) => released || RUN_NOW.includes(slug)).length;
  let count = 0;
  for (const page of pages) {
    const path = join(DIST, page, 'index.html');
    const html = readFileSync(path, 'utf8');
    const next = html.replace(CLOSE, (panel, compact) => {
      const [button, up] = panel.match(JOIN) ?? [];
      if (!button) return panel;
      const own = tool.get(page);
      const id = own && ownCommand(html, own.slug);
      const href = id ? `#${id}` : page === 'open-source/' ? '#run' : `${up}open-source/#run`;
      const words = id ? `Run ${own.name} yourself` : 'Run a tool yourself';
      if (compact) {
        return panel.replace(/<\/p>/, () => ` Or <a class="link" style="color:inherit" href="${href}">run a tool yourself</a> today, free, with one command.</p>`);
      }
      const second = `<a class="btn" href="${href}">${words}</a>`;
      return panel.includes('<div class="btn-row">')
        ? panel.replace(button, () => button + second)
        : panel.replace(button, () => `<div class="btn-row">${button}${second}</div>`);
    });
    if (next === html) continue;
    writeFileSync(path, next);
    count++;
  }
  if (!count) throw new Error('No page closes with the waitlist button');

  const path = join(DIST, 'waitlist/index.html');
  const html = readFileSync(path, 'utf8');
  const form = /(<form class="waitlist" id="waitlist"[\s\S]*?<\/form>)/;
  if (!form.test(html)) throw new Error('waitlist/index.html has no form to add to');
  writeFileSync(
    path,
    html.replace(form, whole => `${whole}
      <p class="measure" style="margin-top:var(--s5)">No need to wait to try one: <a class="link" href="../open-source/#run">run any of ${canRun} tools yourself</a> today, free, on your own computer with one command.</p>`)
  );
  return count + 1;
}
