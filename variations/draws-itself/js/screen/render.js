// A tool screen drawn as it is built: pale blue layout guides and dimension lines run out first, the navy outlines
// grow line by line from left to right (the pen rides the newest one), hatched bars stand in for the words, the
// colour pours in behind the pen, and the real words land last. set(p) poses the whole drawing at p (0..1).
import { PALETTE } from './specs.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.append(e);
  return e;
};
const clamp = (x) => Math.min(Math.max(x, 0), 1);
const mixWhite = (hex, k) => {
  const n = parseInt(hex.slice(1), 16), m = (c) => Math.round(c + (255 - c) * k);
  return `rgb(${m(n >> 16)}, ${m((n >> 8) & 255)}, ${m(n & 255)})`;
};

// frame: the screen's size, its padding for guides and dimensions, and its guides (specs.js wide, phone.js narrow)
export function makeScreen(host, { tilt = '', frame }){
  const { W, H, pad } = frame;
  const svg = el('svg', { viewBox: `${-pad[0]} ${-pad[1]} ${W + pad[0] + pad[2]} ${H + pad[1] + pad[3]}`, class: 'drawn-screen', role: 'img' });
  host.append(svg);
  const defs = el('defs', {}, svg);
  const id = 'h' + Math.random().toString(36).slice(2, 7);
  const pat = el('pattern', { id: id + 'p', width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  el('line', { x1: 0, y1: 0, x2: 0, y2: 7, stroke: '#7c8aa8', 'stroke-width': 1.6 }, pat);
  const clip = el('clipPath', { id: id + 'c' }, defs);
  const flood = el('polygon', { points: '' }, clip);
  const root = el('g', { transform: tilt }, svg);
  const layers = {};
  for (const n of ['guides', 'fills', 'hatch', 'ink', 'words']) layers[n] = el('g', { class: 'ds-' + n }, root);
  layers.fills.setAttribute('clip-path', `url(#${id}c)`);
  let parts = [], guides = [], spec = null, L = null, p = 0, pastel = '#a9e5ed';

  function build(tool, layout){
    spec = tool; L = { ...layout }; pastel = tool.pastel;
    for (const n in layers) layers[n].replaceChildren();
    const list = tool.build(L);
    const fillOf = (f) => (f === 'tool' ? mixWhite(pastel, 0.3) : f === 'sheet' ? '#ffffff' : PALETTE[f] || 'none');
    parts = list.map((q, i) => {
      const o = { q, key: (q.x ?? q.cx ?? q.x1 ?? 0) + (q.y ?? q.cy ?? q.y1 ?? 0) * 0.3 + i * 0.01 };
      if (q.k === 'rect' || q.k === 'circle'){
        const geo = q.k === 'rect' ? { x: q.x, y: q.y, width: q.w, height: q.h, rx: q.r } : { cx: q.cx, cy: q.cy, r: q.r };
        if (q.fill) o.fill = el(q.k, { ...geo, fill: fillOf(q.fill) }, layers.fills);
        if (q.ink) o.ink = el(q.k, { ...geo, fill: 'none', stroke: PALETTE.navy, 'stroke-width': 1.8, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 }, layers.ink);
      } else if (q.k === 'line'){
        o.ink = el('line', { x1: q.x1, y1: q.y1, x2: q.x2, y2: q.y2, stroke: '#9aa6bb', 'stroke-width': 1.4, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 }, layers.ink);
      } else if (q.k === 'text'){
        const w = q.s.length * q.size * 0.53, x0 = q.anchor === 'end' ? q.x - w : q.anchor === 'middle' ? q.x - w / 2 : q.x;
        o.bar = el('rect', { x: x0, y: q.y - q.size * 0.74, width: 0, height: q.size * 0.78, fill: `url(#${id}p)`, 'data-w': w }, layers.hatch);
        o.word = el('text', { x: q.x, y: q.y, 'font-size': q.size, 'font-weight': q.weight, fill: PALETTE[q.color] || q.color, 'text-anchor': q.anchor, opacity: 0 }, layers.words);
        o.word.textContent = q.s;
      } else if (q.k === 'mark'){
        o.word = el('image', { href: `/marks/${q.slug}.svg`, x: q.x, y: q.y, width: q.size, height: q.size, opacity: 0 }, layers.words);
        o.ink = el('rect', { x: q.x, y: q.y, width: q.size, height: q.size, rx: 8, fill: 'none', stroke: PALETTE.navy, 'stroke-width': 1.4, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 }, layers.ink);
      }
      return o;
    });
    parts.sort((a, b) => a.key - b.key);
    parts.forEach((o, i) => { o.t = i / Math.max(parts.length - 1, 1); });
    // guides and dimensions
    const gl = frame.guides(L, tool);
    guides = gl.g.map((g) => el('line', { ...g, stroke: '#7ea3db', 'stroke-width': 1.1, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 }, layers.guides));
    for (const d of gl.dims){
      const g = el('g', { class: 'ds-dim', opacity: 0 }, layers.guides);
      el('line', { x1: d.x1 + 4, y1: d.y, x2: d.x2 - 4, y2: d.y, stroke: '#4f7cc4', 'stroke-width': 1.2 }, g);
      for (const x of [d.x1, d.x2]) el('line', { x1: x, y1: d.y - 12, x2: x, y2: d.y + 12, stroke: '#4f7cc4', 'stroke-width': 1.2 }, g);
      el('path', { d: `M${d.x1 + 4} ${d.y} l12 -5 v10 Z M${d.x2 - 4} ${d.y} l-12 -5 v10 Z`, fill: '#4f7cc4' }, g);
      const t = el('text', { x: (d.x1 + d.x2) / 2, y: d.y - 10, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 600, fill: '#3f6db8' }, g);
      t.textContent = d.label;
      guides.push(g);
    }
    set(p);
  }

  // the drawing at p: guides 0-.2, outlines .08-.66, hatching .3-.72, colour .55-.9, words .72-1
  function set(v){
    p = v;
    guides.forEach((g, i) => {
      const f = clamp((v - i * 0.012) / 0.18);
      if (g.tagName === 'g') g.setAttribute('opacity', clamp((v - 0.12) / 0.1));
      else g.setAttribute('stroke-dashoffset', 1 - f);
    });
    for (const o of parts){
      const fi = clamp((v - (0.08 + o.t * 0.5)) / 0.08);
      if (o.ink) o.ink.setAttribute('stroke-dashoffset', 1 - fi);
      if (o.bar){
        const fh = clamp((v - (0.3 + o.t * 0.36)) / 0.06), fw = clamp((v - (0.72 + o.t * 0.24)) / 0.04);
        o.bar.setAttribute('width', +o.bar.dataset.w * fh);
        o.bar.setAttribute('opacity', 1 - fw);
        o.word.setAttribute('opacity', fw);
      } else if (o.word) o.word.setAttribute('opacity', clamp((v - (0.6 + o.t * 0.3)) / 0.06));
    }
    // the colour pours in from the left behind the pen, its edge slanted like a stroke of a wide brush
    const fx = -260 + (W + 560) * clamp((v - 0.55) / 0.35);
    flood.setAttribute('points', `-200,-200 ${fx + 140},-200 ${fx - 140},${H + 200} -200,${H + 200}`);
  }

  const pt = () => svg.createSVGPoint();
  return {
    svg, build, set,
    get p(){ return p; },
    get layout(){ return { ...L }; },
    // the pen's point in client px: the end of the newest outline still growing, or of the newest guide
    head(){
      let best = null, ft = 0;
      for (const o of parts){
        if (!o.ink) continue;
        const f = 1 - +o.ink.getAttribute('stroke-dashoffset');
        if (f > 0 && f < 1){ best = o.ink; ft = f; }
      }
      if (!best){
        for (const g of guides) if (g.tagName === 'line'){ const f = 1 - +g.getAttribute('stroke-dashoffset'); if (f > 0 && f < 1){ best = g; ft = f; } }
      }
      if (!best) return null;
      const q = best.getPointAtLength(ft * best.getTotalLength());
      const m = best.getScreenCTM();
      const s = pt(); s.x = q.x; s.y = q.y;
      const r = s.matrixTransform(m);
      return [r.x, r.y];
    },
    // client px to drawing coordinates (for dragging guides)
    toLocal(x, y){ const s = pt(); s.x = x; s.y = y; const r = s.matrixTransform(root.getScreenCTM().inverse()); return [r.x, r.y]; },
    toClient(x, y){ const s = pt(); s.x = x; s.y = y; const r = s.matrixTransform(root.getScreenCTM()); return [r.x, r.y]; },
  };
}
