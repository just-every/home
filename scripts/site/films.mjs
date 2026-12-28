// A tool's film lives on its own page (/<slug>/#see-h). The tools' READMEs on GitHub still say "Watch the full demo"
// with the address the films had on an earlier homepage, /#vol-<slug>, and a hash never reaches the server, so the
// homepage itself sends those visitors on (toFilm, in every arm's head, head.mjs). Also under each film: the way to
// ask for the tool to be run for you. Made here and not in site/, so a site:sync keeps both.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DIST } from './paths.mjs';

export const FORM = 'https://pencil-rerb7bfc8fd0634b259ce860.runeditrun.workers.dev/f/plan-request';
const CAPTION = /(<figure class="tool-film[^>]*data-film[\s\S]*?<figcaption>[^<]*)(<\/figcaption>)/;

/** The slugs of the tools whose page has a film; adds the line under each film. */
export function captionFilms(pages, tools) {
  const slugs = [];
  for (const tool of tools) {
    if (!pages.includes(`${tool.slug}/`)) continue;
    const path = join(DIST, tool.slug, 'index.html');
    const html = readFileSync(path, 'utf8');
    if (!html.includes('data-film')) continue;
    if (!html.includes('id="see-h"') || !CAPTION.test(html)) {
      throw new Error(`/${tool.slug}/ has a film without its #see-h heading or caption`);
    }
    const ask = ` Want ${tool.name} run for you? <a class="link" href="${FORM}">Tell us what you need</a> in seven short questions.`;
    writeFileSync(path, html.replace(CAPTION, (whole, before, after) => `${before}${ask}${after}`));
    slugs.push(tool.slug);
  }
  if (!slugs.length) throw new Error('No tool page has a film');
  return slugs;
}

/** The homepage's script: /#vol-<slug> goes to that tool's film, before anything is drawn or counted. */
export function toFilm(slugs) {
  return `<script>(function(m){if(m&&${JSON.stringify(slugs)}.indexOf(m[1])>-1)location.replace('/'+m[1]+'/#see-h')})(/^#vol-([a-z]+)$/.exec(location.hash))</script>`;
}
