// "This used to take a building." A nine-storey office drawn in section (art/building.svg, drawn for this page),
// a department to every floor. Scrolling presses it down like a paper model: the roof rides down on the top floor,
// and each floor's room folds flat onto its slab, top first, until the slabs lie in one neat stack, a stripe of
// every department's colour. The roof lifts away, the street goes quiet, and the stack is your desk (desk-art.js):
// it draws in and deepens into the desk's top, stands up on its body, and the one sheet lands on the pad beside the
// mug's ring, as it lies on the desk you started on. The building it was stays as a dashed ghost.
import { STILL, onScroll, trackProgress, clamp01, span, mix, svgEl } from './util.js';
import { INK, inkDefs, softShadow, view, line } from './ink.js';
import { makeDesk } from './desk-art.js';

const section = document.querySelector('.tower');
const sub = document.querySelector('.tower-sub');
const holder = document.querySelector('.tower-art');

// the drawing's own measures: the floors' slabs run from x 94 to 458, a storey is 56 tall (a 47 room on a 9 slab),
// the ground floor's slab foot is at 638, the top floor's room starts at 134, the flank runs 78 right and 26 up
const X0 = 94, XW = 364, FOOT = 638, ROOM = 47, SLAB = 9, TOPY = 134, DP = 186;
const v = view(0.42, 0.14);
// the desk: its width, how far it tips toward you, and a closed floor's stripe once it has settled into the top's edge
// banding (nine of them and the lid make the hero desk's top, 0.14 of its width-unit thick)
const W1 = 300, KY_DESK = 0.3, S1 = 1.55, LID1 = 8;

// a floor landing on the one below: it overshoots a hair and settles
const land = (t) => { const c = 1.3; t = clamp01(t); return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

function setup(svg){
  const NS = 'http://www.w3.org/2000/svg';
  const side = svg.querySelector('#side'), roof = svg.querySelector('#roof'), ground = svg.querySelector('#ground');
  // each floor: its room (everything above the slab, the plate with it), its slab, and its colour
  const F = [...Array(9)].map((_, i) => {
    const fl = svg.querySelector(`#floor-${i + 1}`);
    const slabTop = FOOT - i * (ROOM + SLAB) - SLAB;
    const room = document.createElementNS(NS, 'g'), slab = document.createElementNS(NS, 'g');
    [...fl.children].forEach((el) => {
      const b = el.getBBox();
      (b.y >= slabTop - 0.5 && !el.classList.contains('plate') ? slab : room).appendChild(el);
    });
    fl.append(room, slab);
    const plate = fl.querySelector('.plate');
    const t = svgEl('text', { x: 140.2, y: slabTop - ROOM + 6.5 + 11.4, 'text-anchor': 'middle', 'font-size': 10.2, 'font-weight': 640, 'letter-spacing': '-0.01em', fill: INK, 'font-family': 'Inter, system-ui, sans-serif' }, plate);
    // the page's own departments (the floor plan below names the same nine); a long name is set a little tighter
    t.textContent = fl.dataset.department === 'Rotas' ? 'Field service' : fl.dataset.department;
    if (t.getComputedTextLength() > 50) t.setAttribute('font-size', (10.2 * 50 / t.getComputedTextLength()).toFixed(2));
    const colour = fl.querySelector('rect[height="9"]')?.getAttribute('fill') || '#e6dfcf';
    return { fl, room, slabTop, colour };
  });

  // the ink kit, the ghost, the floor the desk will stand on, and the desk
  const { defs, T } = inkDefs(svg, 'tw');
  const shadowFill = softShadow(defs, 'tw-soft', 0.18);
  const GY = FOOT + 2;
  const pg = v.at(0, FOOT);
  const ghost = svgEl('g', { fill: 'none', stroke: INK, 'stroke-width': 1.1, 'stroke-dasharray': '5 5', opacity: 0 });
  svg.insertBefore(ghost, side);
  {
    const H = FOOT - TOPY + 8;
    svgEl('path', { d: line([pg(96, 0, 0), pg(96, H, 0), pg(456, H, 0), pg(456, 0, 0)]) + line([pg(456, H, 0), pg(456, H, DP), pg(456, 0, DP)]) + line([pg(96, H, 0), pg(96, H, DP), pg(456, H, DP)]) }, ghost);
    let d = '';
    for (let k = 1; k < 9; k++){ const y = k * (ROOM + SLAB); d += line([pg(96, y, 0), pg(456, y, 0), pg(456, y, DP)]); }
    svgEl('path', { d, 'stroke-opacity': 0.5 }, ghost);
  }
  const floorLine = svgEl('path', { d: `M${X0 - 140},${GY}H${X0 + XW + 220}`, stroke: INK, 'stroke-width': 1.6, opacity: 0 }, svg);
  const dv = view(0.42, 0.14);
  const desk = makeDesk(svg, { v: dv, T, shadowFill, stripes: F.map((f) => f.colour).reverse() });

  const narrow = matchMedia('(max-width: 760px)');
  const box0 = () => (narrow.matches ? [76, 16, 480, 700] : [0, 0, 620, 760]);

  function draw(c){
    // 1. the rooms fold flat, the top one first; everything above a folding room rides down with it
    let below = 0;
    const k = F.map((f, i) => land((c - (0.04 + (8 - i) * 0.05)) / 0.2));
    F.forEach((f, i) => {
      f.fl.setAttribute('transform', `translate(0 ${below.toFixed(2)})`);
      const s = Math.max(1 - k[i], 0.0001);
      f.room.setAttribute('transform', `translate(0 ${f.slabTop}) scale(1 ${s.toFixed(4)}) translate(0 ${-f.slabTop})`);
      f.room.style.opacity = (1 - span(k[i], 0.4, 0.92)).toFixed(3);
      below += ROOM * Math.min(k[i], 1.02);
    });
    // floors are translated by what folded beneath them: the top floor's own room folds too
    const top = TOPY + below;
    const sc = (FOOT - top) / (FOOT - TOPY);
    side.setAttribute('transform', `translate(0 ${FOOT}) scale(1 ${sc.toFixed(4)}) translate(0 ${-FOOT})`);
    const off = span(c, 0.5, 0.62);
    roof.setAttribute('transform', `translate(0 ${(below - 80 * off).toFixed(2)})`);
    roof.style.opacity = (1 - off).toFixed(3);

    // 2. the stack is a desk: it takes over, draws in, deepens, tips toward you and stands up
    const sw = span(c, 0.6, 0.64), m = span(c, 0.62, 0.88);
    F.forEach((f) => { f.fl.style.opacity = (1 - sw).toFixed(3); });
    side.style.opacity = (1 - sw).toFixed(3);
    ground.style.opacity = (1 - span(c, 0.55, 0.66)).toFixed(3);
    floorLine.style.opacity = span(c, 0.58, 0.68).toFixed(3);
    desk.g.style.opacity = sw.toFixed(3);
    desk.g.style.display = sw > 0.001 ? '' : 'none';
    dv.ky = mix(v.ky, KY_DESK, m);
    const w = mix(XW, W1, m), U = w / 1.9, stripe = mix(SLAB, S1, m), lidH = mix(0.6, LID1, m);
    const cx = X0 + XW / 2;
    desk.set({ x0: cx - w / 2, ground: GY, w, depth: mix(DP, 1.3 * U, m), inset: m, bodyH: mix(GY - FOOT + 0.01, 0.78 * U - 9 * stripe - lidH, m),
      stripe: stripe / U, lid: lidH / U, detail: span(c, 0.74, 0.88), sheetIn: span(c, 0.86, 0.96), pillIn: span(c, 0.93, 0.99) });
    ghost.setAttribute('opacity', (0.4 * span(c, 0.3, 0.75)).toFixed(3));

    // the camera closes in on the desk as it forms
    // (on the phone the frame is wider and set further left, so the desk's shaded right side stays in it)
    const b0 = box0(), dW = narrow.matches ? 450 : 440;
    const b1 = narrow.matches ? [cx - dW * 0.4, GY - dW * 0.8, dW, dW * 0.95] : [cx - dW * 0.45, GY - dW * 0.78, dW, dW * 0.92];
    const z = span(c, 0.58, 0.9);
    svg.setAttribute('viewBox', b0.map((a, i) => mix(a, b1[i], z).toFixed(1)).join(' '));
    sub.classList.toggle('on', c > 0.9);
  }

  let last = STILL ? 1 : -1;
  if (STILL) draw(1);
  else onScroll(() => {
    const c = Math.round(clamp01((trackProgress(section) - 0.04) / 0.86) * 1000) / 1000;
    if (c !== last){ last = c; draw(c); }
  });
  narrow.addEventListener('change', () => draw(Math.max(last, 0)));
}

async function load(){
  const res = await fetch(new URL('../art/building.svg', import.meta.url));
  const svg = document.importNode(new DOMParser().parseFromString(await res.text(), 'image/svg+xml').documentElement, true);
  holder.replaceWith(svg);
  setup(svg);
}
load();
