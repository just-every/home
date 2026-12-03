// Terms we use: find-as-you-type, and a check that the page and the hover definitions (data/glossary.js)
// say the same thing. Both come from site-copy/glossary.md; if they drift, the console says which term.
import { GLOSSARY } from '../data/glossary.js';

const index = document.querySelector('.gloss-index');
const indexCount = index.querySelector('.eyebrow');
const groups = [...document.querySelectorAll('[data-group]')].map((section) => {
  const link = index.querySelector(`a[href="#${section.id}"]`);
  return {
    section,
    item: link.closest('li'),
    count: link.querySelector('.num'),
    entries: [...section.querySelectorAll('.entry[data-term]')],
  };
});
const entries = groups.flatMap((group) => group.entries);
const input = document.getElementById('gloss-q');
const status = document.getElementById('gloss-status');
const empty = document.getElementById('gloss-empty');

for (const el of entries) {
  const key = el.dataset.term.toLowerCase();
  const hover = GLOSSARY[key];
  if (!hover) { console.error(`glossary: "${el.dataset.term}" is on the page but not in data/glossary.js`); continue; }
  const def = el.querySelector('dd').textContent.trim();
  if (hover.def.replace(/`/g, '') !== def) console.error(`glossary: "${el.dataset.term}" differs between the page and data/glossary.js; run the build and glossary/make.mjs`);
}

const norm = (s) => s.toLowerCase();
function find() {
  const q = norm(input.value.trim());
  let shown = 0;
  for (const group of groups) {
    let matched = 0;
    for (const el of group.entries) {
      const hit = !q || norm(el.dataset.term).includes(q) || norm(el.querySelector('dd').textContent).includes(q);
      el.hidden = !hit;
      if (hit) matched++;
    }
    group.section.hidden = matched === 0;
    group.section.classList.toggle('is-ruled', matched > 0 && shown > 0);
    group.item.hidden = matched === 0;
    group.count.textContent = String(matched);
    shown += matched;
  }
  index.hidden = shown === 0;
  indexCount.textContent = `${shown} ${shown === 1 ? 'term' : 'terms'}`;
  empty.hidden = shown > 0 || !q;
  status.textContent = q ? `${shown} of ${entries.length} terms` : '';
}
input?.addEventListener('input', find);
