// Hover definitions for glossary terms. Mark a term in running text:
//   <button type="button" class="term" data-term="Handover">handover</button>
// The definition comes from site/data/glossary.js (generated from site-copy/glossary.md by build/build.mjs).
import { GLOSSARY } from '../../data/glossary.js';

let uid = 0;
export function initTerms(root = document) {
  root.querySelectorAll('.term[data-term]').forEach((el) => {
    const entry = GLOSSARY[el.dataset.term.toLowerCase()];
    if (!entry) { console.error(`terms: no glossary entry for "${el.dataset.term}"`); return; }
    const tip = document.createElement('span');
    tip.className = 'term-tip'; tip.setAttribute('role', 'tooltip'); tip.id = `term-tip-${++uid}`;
    tip.innerHTML = `<b></b><span></span>`;
    tip.firstChild.textContent = entry.term; tip.lastChild.textContent = entry.def;
    el.append(tip);
    // a term is a button, so a line may break between it and the punctuation after it: keep them together
    const next = el.nextSibling;
    const m = next && next.nodeType === 3 && next.data.match(/^[,.;:)!?]+/);
    if (m) {
      const nb = document.createElement('span');
      nb.className = 'term-nb';
      el.replaceWith(nb);
      nb.append(el, m[0]);
      next.data = next.data.slice(m[0].length);
    }
    el.setAttribute('aria-describedby', tip.id);
    // keep an open note inside the window: shift it left by what would spill over the right edge
    const fit = () => requestAnimationFrame(() => {
      tip.style.removeProperty('--tip-dx');
      if (getComputedStyle(tip).position !== 'absolute') return;
      const r = tip.getBoundingClientRect(), edge = document.documentElement.clientWidth - 12;
      if (r.width && r.right > edge) tip.style.setProperty('--tip-dx', `${Math.round(Math.max(edge - r.right, 12 - r.left))}px`);
    });
    el.addEventListener('mouseenter', fit);
    el.addEventListener('focus', fit);
    el.addEventListener('click', () => { el.classList.toggle('is-open'); fit(); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') el.classList.remove('is-open'); });
    el.addEventListener('blur', () => el.classList.remove('is-open'));
  });
}
