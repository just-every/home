// The engraving kit the drawn set pieces share (the tower, your desk at the close): the hero's navy ink on warm
// paper, tone carried by the pitch and weight of parallel rules, an oblique projection (depth runs up and to the
// right) and small path helpers. Every pattern is userSpaceOnUse, so rules never crawl when a shape changes.
import { svgEl } from './util.js';

export const INK = '#0b2660';
export const PAPER = '#f2ecdf';
export const SHEET = '#fffdf8';
export const VERM = '#e0482b';
export const VERM_DEEP = '#a8321b';
// An oblique view: one unit of depth moves a point kx right and ky up. at(ox, oy) is the projection anchored there
// (x right, y up, z into the page); plane(ex, ey) the matrix that lays a flat drawing (u across, v into the page)
// onto a horizontal plane whose near left corner projects to (ex, ey); faces(n) whether a face with world normal n
// turns toward the eye; key(points) how far away a part is, for drawing far to near.
export function view(kx, ky){
  const o = {
    kx, ky,
    at: (ox, oy) => (x, y, z = 0) => [ox + x + z * o.kx, oy - y - z * o.ky],
    plane: (ex, ey) => `matrix(1 0 ${o.kx} ${-o.ky} ${f(ex)} ${f(ey)})`,
    faces: (n) => -o.kx * n[0] - o.ky * n[1] + n[2] < 0,
    key: (P) => P.reduce((a, p) => a - o.kx * p[0] - o.ky * p[1] + p[2], 0) / P.length,
  };
  return o;
}

const f = (n) => (Math.round(n * 10) / 10).toString();
export const pts = (a) => a.map((p) => f(p[0]) + ',' + f(p[1])).join(' ');
export const line = (a, close = false) => 'M' + a.map((p) => f(p[0]) + ',' + f(p[1])).join('L') + (close ? 'Z' : '');

// The tones. Each is a pattern of rules over a ground colour; ids are prefixed per drawing so two drawings can
// share a page.
export function inkDefs(svg, pre){
  const defs = svgEl('defs', {}, svg);
  const hatch = (name, { angle = 0, pitch = 4, w = 0.75, op = 0.5, bg = null, cross = false, color = INK }) => {
    const id = `${pre}-${name}`;
    const p = svgEl('pattern', { id, width: pitch, height: pitch, patternUnits: 'userSpaceOnUse', patternTransform: `rotate(${angle})` }, defs);
    if (bg) svgEl('rect', { width: pitch, height: pitch, fill: bg }, p);
    svgEl('line', { x1: 0, y1: pitch / 2, x2: pitch, y2: pitch / 2, stroke: color, 'stroke-width': w, 'stroke-opacity': op }, p);
    if (cross) svgEl('line', { x1: pitch / 2, y1: 0, x2: pitch / 2, y2: pitch, stroke: color, 'stroke-width': w * 0.8, 'stroke-opacity': op * 0.7 }, p);
    return `url(#${id})`;
  };
  const T = {
    // the lit side of a box: light vertical rules
    side: hatch('side', { angle: 90, pitch: 3.6, w: 0.7, op: 0.42, bg: '#ebe4d4' }),
    // the side in shade, and the dark recess under a slab
    sideDark: hatch('sided', { angle: 90, pitch: 3, w: 0.85, op: 0.62, bg: '#ddd5c3' }),
    shade: hatch('shade', { angle: 90, pitch: 2.6, w: 0.85, op: 0.7, bg: '#d3cab6', cross: true }),
    // a shadow cast on paper or on a top: diagonal rules, no ground
    cast: hatch('cast', { angle: 45, pitch: 3.2, w: 0.8, op: 0.5 }),
    castSoft: hatch('casts', { angle: 45, pitch: 4.2, w: 0.7, op: 0.32 }),
    // a section cut through the ground
    earth: hatch('earth', { angle: 45, pitch: 7, w: 1, op: 0.42 }),
    // the engraving over a floor's wash, and level rules on a back wall
    fine: hatch('fine', { angle: -32, pitch: 4.6, w: 0.65, op: 0.28 }),
    level: hatch('level', { angle: 0, pitch: 3.6, w: 0.6, op: 0.3 }),
    // glazing: a cool pale ground ruled lightly on the diagonal
    glass: hatch('glass', { angle: -58, pitch: 5, w: 0.6, op: 0.18, bg: '#e2e8ec' }),
    glassDark: hatch('glassd', { angle: 90, pitch: 2.8, w: 0.7, op: 0.45, bg: '#cfd8df' }),
    // a top seen in light: the faintest level rules, so it still reads as printed
    top: hatch('top', { angle: 0, pitch: 4.2, w: 0.5, op: 0.08, bg: '#f8f3e8' }),
  };
  return { defs, hatch, T };
}

// a soft radial falloff (contact shadows): ink at the centre, nothing at the rim
export function softShadow(defs, id, op = 0.22){
  const g = svgEl('radialGradient', { id }, defs);
  svgEl('stop', { offset: '0', 'stop-color': INK, 'stop-opacity': op }, g);
  svgEl('stop', { offset: '0.55', 'stop-color': INK, 'stop-opacity': op * 0.55 }, g);
  svgEl('stop', { offset: '1', 'stop-color': INK, 'stop-opacity': 0 }, g);
  return `url(#${id})`;
}

// the convex hull of projected points (monotone chain): the silhouette of a prism, a cylinder or a cushion
export function hull(P){
  const a = P.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cr = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const lo = [], up = [];
  for (const p of a){ while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = a.length - 1; i >= 0; i--){ const p = a[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
// a rounded rectangle's outline, w by h about its centre, corner radius r, as n points per corner
export function roundRect(w, h, r, n = 5){
  const out = [];
  const c = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 1], [-w / 2 + r, -h / 2 + r, 2], [w / 2 - r, -h / 2 + r, 3]];
  for (const [cx, cy, q] of c) for (let i = 0; i <= n; i++){ const a = (q + i / n) * Math.PI / 2; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return out;
}
