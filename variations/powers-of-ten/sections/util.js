// Shared by the set pieces below the hero: the still flag, scroll progress through a sticky track, one scroll/resize
// loop for every piece, and SVG element helpers.
const q = new URLSearchParams(location.search);
export const STILL = q.get('still') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
if (STILL) document.documentElement.classList.add('is-still');

export const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
export const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const span = (x, a, b) => smooth((x - a) / (b - a));
export const mix = (a, b, t) => a + (b - a) * t;

// how far the page has scrolled through a tall section whose stage sticks: 0 as it arrives, 1 as it leaves
export function trackProgress(el){
  const r = el.getBoundingClientRect();
  const run = r.height - innerHeight;
  return run > 0 ? clamp01(-r.top / run) : (r.top < innerHeight * 0.5 ? 1 : 0);
}

// one rAF-throttled loop for all pieces: each registers fn() and is called when the page scrolls or resizes
const subs = new Set();
let queued = false;
function tick(){ queued = false; subs.forEach((fn) => fn()); }
function queue(){ if (!queued){ queued = true; requestAnimationFrame(tick); } }
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);
export function onScroll(fn){ subs.add(fn); queue(); }

const NS = 'http://www.w3.org/2000/svg';
export function svgEl(tag, attrs = {}, parent){
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
export const pts = (a) => a.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
