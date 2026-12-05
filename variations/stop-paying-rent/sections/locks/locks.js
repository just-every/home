// "Every lock opens.": a wall of the thirty-five tools, each grey behind a padlock. The first touch of the cursor (or a
// finger, or Enter on the wall) springs every lock in a wave that runs out from that point: shackles flip open, locks
// drop away, and each tool takes its own colours.
import { TOOLS } from '../tools-data.js';

const LOCK = `<svg class="lk-lock" viewBox="0 0 48 62" aria-hidden="true"><g class="lk-shackle"><path class="lk-sh-o" d="M13 28V17a11 11 0 0 1 22 0v11"/><path class="lk-sh-i" d="M13 27V17a11 11 0 0 1 22 0v10"/></g><rect class="lk-body" x="5" y="28" width="38" height="30" rx="7"/><path class="lk-lit" d="M11 33.5h26"/><path class="lk-dark" d="M10 53h28"/><circle class="lk-hole" cx="24" cy="41" r="4"/><path class="lk-hole" d="M22 43h4l1 8h-6z"/></svg>`;

export function setupLocks(root){
  const wall = root.querySelector('[data-lock-wall]');
  const status = root.querySelector('[data-locks-status]');
  const still = document.documentElement.classList.contains('is-still');
  wall.innerHTML = TOOLS.map((t) => `<div class="lk" style="--pastel:${t.pastel};--accent:${t.accent}">
    <span class="lk-tile"><img src="/marks/${t.slug}.svg" alt="" width="64" height="64" loading="lazy" decoding="async">${LOCK}</span>
    <span class="lk-name">${t.name}</span><span class="lk-fn">${t.fn}</span></div>`).join('');
  wall.tabIndex = 0;
  const cards = [...wall.children];
  let open = false;

  function spring(x, y){
    if (open) return;
    open = true;
    // every card's delay is its distance from the touch: one wave across the whole wall
    for (const c of cards){
      const r = c.getBoundingClientRect();
      const d = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y);
      c.style.setProperty('--d', `${Math.round(d * 0.75)}ms`);
    }
    wall.classList.add('is-open');
    status.textContent = 'Every lock is open.';
  }
  function relock(){
    open = false;
    wall.classList.remove('is-open');
    cards.forEach((c) => c.style.setProperty('--d', '0ms'));
  }
  wall.addEventListener('pointermove', (e) => spring(e.clientX, e.clientY));
  wall.addEventListener('pointerdown', (e) => spring(e.clientX, e.clientY));
  wall.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    const r = wall.getBoundingClientRect();
    spring(r.left, r.top);
  });
  // a still shows the wave caught half way across
  if (still){
    const r = wall.getBoundingClientRect();
    cards.forEach((c, i) => { if (i % 7 < 4) c.classList.add('is-caught'); });
    wall.classList.add('is-half');
    void r;
  }
  return { relock };
}
