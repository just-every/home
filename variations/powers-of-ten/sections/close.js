// "Take your seat." A founder's desk, its chair pulled out and turned to you, the lamp on (art/seat.svg, drawn for
// this page). Its one sheet is redrawn here as the sheet on the desk you started on: Nectar's mark top left, five
// ragged lines, the vermilion tab standing proud of the far edge. As the drawing comes into view the chair rolls
// out to you and the sheet settles; when the waitlist really takes you (waitlist.js puts its answer in the form's
// place) the chair rolls in to the desk and the sheet takes its Approve. The Review strip's "Play the close" replays it.
import { STILL, svgEl } from './util.js';
import { INK, SHEET, VERM, VERM_DEEP } from './ink.js';

const close = document.querySelector('.close');
const form = document.getElementById('home-waitlist');
const holder = document.querySelector('.close-art');

// the sheet in the drawing: its near left corner, and its near right and far left ones
const A = [350.3, 212.6], B = [400.6, 223.4], D = [388, 190.5];
const at = (s, t) => [A[0] + s * (B[0] - A[0]) + t * (D[0] - A[0]), A[1] + s * (B[1] - A[1]) + t * (D[1] - A[1])];
const LINES = [0, 1, 2, 3, 4].map((i) => ({ t: 0.66 - i * 0.09, end: 0.84 - 0.22 * ((i * 0.618 + 0.3) % 1) }));

function redrawSheet(svg){
  const g = svgEl('g', { id: 'approval-sheet' });
  svg.querySelector('#approval-sheet').replaceWith(g);
  // drawn on the unit square and laid onto the desk by the sheet's own corners; strokes keep their screen width
  const flat = svgEl('g', { transform: `matrix(${B[0] - A[0]} ${B[1] - A[1]} ${D[0] - A[0]} ${D[1] - A[1]} ${A[0]} ${A[1]})` }, g);
  const ns = { 'vector-effect': 'non-scaling-stroke', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
  svgEl('polygon', { points: '0.03,-0.05 1.04,-0.05 1.04,0.96 0.03,0.96', fill: '#a9b7c4', opacity: 0.5 }, flat);
  svgEl('polygon', { points: '0,0 1,0 1,1 0,1', fill: SHEET, stroke: INK, 'stroke-width': 1.5, ...ns }, flat);
  let d = '';
  LINES.forEach((l) => { d += `M0.15,${l.t}H${l.end.toFixed(3)}`; });
  svgEl('path', { d, stroke: INK, 'stroke-width': 1.2, 'stroke-opacity': 0.8, fill: 'none', ...ns }, flat);
  // the mark, the right way up once the plane has laid it down (the sheet is 0.46 wide by 0.58 deep)
  const mw = 0.26, mh = 0.26 * 0.46 / 0.58;
  // (drawn at 100 units and scaled down: an image only a fraction of a unit across is rasterised to nothing)
  svgEl('image', { href: '/marks/nectar.svg', width: 100, height: 100 * mh / mw, preserveAspectRatio: 'none', transform: `matrix(${mw / 100} 0 0 ${-mw / 100} ${0.22 - mw / 2} ${0.83 + mh / 2})` }, flat);
  svgEl('rect', { x: 0.73, y: 0.74, width: 0.14, height: 0.34, fill: VERM, stroke: INK, 'stroke-width': 0.8, ...ns }, flat);
  // its Approve, standing on the near half as the hero's does: it comes once you have taken your seat
  const c = at(0.5, 0.26);
  const pill = svgEl('g', { class: 'seat-pill', transform: `translate(${c[0].toFixed(1)} ${c[1].toFixed(1)})` }, g);
  const inner = svgEl('g', { class: 'seat-pill-in' }, pill);
  svgEl('rect', { x: -25, y: -7, width: 50, height: 16, rx: 8, fill: VERM_DEEP }, inner);
  svgEl('rect', { x: -25, y: -8.5, width: 50, height: 16, rx: 8, fill: VERM }, inner);
  const t = svgEl('text', { x: 0, y: 2.6, 'text-anchor': 'middle', 'font-size': 8.4, 'font-weight': 640, fill: '#fff', 'font-family': 'Inter, system-ui, sans-serif' }, inner);
  t.textContent = 'Approve';
}

// the room opens to the left: its left wall goes, and the back wall's foot and the floorboards run on under the
// form, fading out, so the form and the room are one scene
function openRoom(svg){
  const room = svg.querySelector('#room');
  const paths = [...room.querySelectorAll('path')];
  const RUN = 560;
  const run = svgEl('g', { id: 'floor-run', mask: 'url(#floor-run-fade)' });
  const defs = svgEl('defs', {}, run);
  const grad = svgEl('linearGradient', { id: 'floor-run-grad', gradientUnits: 'userSpaceOnUse', x1: -200, y1: 0, x2: 190, y2: 0 }, defs);
  svgEl('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': 0 }, grad);
  svgEl('stop', { offset: 0.75, 'stop-color': '#fff', 'stop-opacity': 1 }, grad);
  const mask = svgEl('mask', { id: 'floor-run-fade', maskUnits: 'userSpaceOnUse', x: -400, y: -100, width: 1200, height: 800 }, defs);
  svgEl('rect', { x: -400, y: -100, width: 1200, height: 800, fill: 'url(#floor-run-grad)' }, mask);
  paths.forEach((el) => {
    const m = el.getAttribute('d').match(/^M([\d.]+) ([-\d.]+)L([\d.]+) ([-\d.]+)(Z|L.*)?$/);
    if (!m) return;
    const [x0, y0, x1, y1] = m.slice(1, 5).map(Number);
    if (m[5]){
      // the back wall's foot: a strip; run it on to the left
      if (m[5].startsWith('L')) svgEl('path', { d: `M${x0} ${y0}L${x0 - RUN} ${y0 - RUN * 0.202}L${x0 - RUN} ${y0 - 19.6 - RUN * 0.195}L197.4 219.5Z`, fill: el.getAttribute('fill'), opacity: el.getAttribute('opacity') }, run);
      return;
    }
    const k = (y1 - y0) / (x1 - x0);
    if (x1 < x0 || Math.abs(k) > 0.4){ el.remove(); return; }          // the left wall's lines and the corner post
    if (x1 - x0 < 200) return;                                         // the short cross joints stay as they are
    svgEl('path', { d: `M${x0} ${y0}L${(x0 - RUN).toFixed(1)} ${(y0 - RUN * k).toFixed(1)}`, fill: 'none', stroke: el.getAttribute('stroke'), 'stroke-width': el.getAttribute('stroke-width'), opacity: el.getAttribute('opacity') }, run);
  });
  room.prepend(run);
}

function seat(){
  close.classList.remove('seated');
  void close.offsetWidth;
  close.classList.add('seated');
}

async function load(){
  const res = await fetch(new URL('../art/seat.svg', import.meta.url));
  const svg = new DOMParser().parseFromString(await res.text(), 'image/svg+xml').documentElement;
  const node = document.importNode(svg, true);
  redrawSheet(node);
  openRoom(node);
  holder.replaceWith(node);
  // the chair's floor shadows (its base and five casters, in front of the desk) roll with it
  const cs = svgEl('g', { id: 'chair-shadow' }, node.querySelector('#floor-shadows'));
  [...cs.parentNode.children].forEach((e) => { const b = e.getBBox(); if (e !== cs && b.y > 385 && b.x < 360) cs.appendChild(e); });
  // the entrance: once, as the drawing comes into view
  if (STILL){ close.classList.add('in'); return; }
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)){ requestAnimationFrame(() => close.classList.add('in')); io.disconnect(); }
  }, { threshold: 0.35 });
  io.observe(node);
}
load();

// the payoff waits for the real answer: the form hidden and the answer in its place
let answered = null;
new MutationObserver(() => {
  const done = document.getElementById('home-waitlist-done');
  if (form.hidden && done && done !== answered){ answered = done; seat(); }
}).observe(form.parentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });

// the Review strip is a reviewer's aid: it shows only when the address asks for it
const review = document.querySelector('.review');
review.hidden = new URLSearchParams(location.search).get('review') !== '1';
review.querySelector('[data-replay="seat"]').addEventListener('click', () => {
  close.scrollIntoView({ behavior: STILL ? 'auto' : 'smooth', block: 'center' });
  setTimeout(seat, STILL ? 0 : 500);
});
