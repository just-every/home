// Desks in two-point perspective as SVG line work, for the sections that draw desks large: the same parts as the
// hall's desks (home/desk-shape.js). A drawing is built per desk (deskDrawing) and a scene of desks is rendered
// together (renderScene), so that what is in front hides what is behind across every desk: construction lines on
// the floor first, then soft floor shadows, then every part of every desk in occlusion order (depth-sort.js), each
// part's faces in paper, its visible edges and its hatching. Every stroke carries its own window of its desk's
// progress, so a desk's set(p) poses it anywhere between bare paper and finished.
import { PARTS, STAMP } from '../home/desk-shape.js';
import { occlusionOrder } from './depth-sort.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.append(e); return e; };
const clamp = (x) => Math.min(Math.max(x, 0), 1);

export function camera({ yaw = 0.69, eye = [3.4, 2.5, 3.6], F = 520, cx = 0, cy = 0 } = {}){
  const r = [Math.cos(yaw), 0, -Math.sin(yaw)], f = [-Math.sin(yaw), 0, -Math.cos(yaw)];
  const proj = (p) => {
    const d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
    const z = d[0] * f[0] + d[2] * f[2], x = d[0] * r[0] + d[2] * r[2];
    return [cx + (F * x) / z, cy - (F * d[1]) / z];
  };
  const vp = (dir) => { const z = dir[0] * f[0] + dir[2] * f[2], x = dir[0] * r[0] + dir[2] * r[2]; return [cx + (F * x) / z, cy]; };
  return { proj, eye, vpL: vp([-1, 0, 0]), vpR: vp([0, 0, -1]), horizon: cy };
}

const FACES = [
  // [axis, side, corner indices (bit0 x, bit1 y, bit2 z)]
  [0, 1, [1, 3, 7, 5]], [0, 0, [0, 4, 6, 2]], [1, 1, [2, 6, 7, 3]], [2, 1, [4, 5, 7, 6]], [2, 0, [0, 2, 3, 1]],
];
const corner = (b, i) => [i & 1 ? b[3] : b[0], i & 2 ? b[4] : b[1], i & 4 ? b[5] : b[2]];
const ORDER = ['ped', 'leg', 'top', 'stand', 'mon'];

// one desk at (x, z): its guides, its parts (each with faces, edges and details in drawing order), its shadow and stamp
export function deskDrawing(cam, at = [0, 0], { guides = true, tint = '#a9e5ed' } = {}){
  const W = (p) => [p[0] + at[0], p[1], p[2] + at[1]];
  const P = (p) => cam.proj(W(p));
  const eye = cam.eye;
  const T = PARTS.top;
  const gd = [];
  if (guides){
    // the footprint, run past its corners, and the corners sent to both vanishing points
    const e = 0.9, y = 0;
    for (const [a, b] of [[[T[0] - e, y, T[5]], [T[3] + e, y, T[5]]], [[T[3], y, T[5] + e], [T[3], y, T[2] - e]], [[T[3] + e, y, T[2]], [T[0] - e, y, T[2]]], [[T[0], y, T[2] - e], [T[0], y, T[5] + e]]]) gd.push({ kind: 'guide', a: P(a), b: P(b) });
    for (const c of [[T[3], T[4], T[5]], [T[0], T[4], T[5]], [T[3], T[4], T[2]]]){ gd.push({ kind: 'guide', a: cam.vpL, b: P(c) }, { kind: 'guide', a: cam.vpR, b: P(c) }); }
  }
  // the under-drawing: every part's box in light pencil, all the parts' footprints first, then their rising corners,
  // then their upper outlines, laid while the request is typed so the desk then inks over its own construction
  const pencil = [];
  const phases = [[[0, 1], [1, 5], [5, 4], [4, 0]], [[0, 2], [1, 3], [5, 7], [4, 6]], [[2, 3], [3, 7], [7, 6], [6, 2]]];
  for (const edges of phases){
    for (const name of ['top', 'ped', 'leg', 'mon']){
      const b = PARTS[name];
      for (const [i, j] of edges) pencil.push({ kind: 'pencil', a: P(corner(b, i)), b: P(corner(b, j)) });
    }
  }
  pencil.forEach((it, k) => { it.s0 = (0.8 * k) / pencil.length; it.s1 = it.s0 + 0.2; });
  const parts = [];
  for (const name of ORDER){
    const b = PARTS[name];
    const items = [];
    const front = FACES.filter(([ax, side, idx]) => {
      const c = W(corner(b, idx[0]));
      const n = [0, 0, 0]; n[ax] = side ? 1 : -1;
      return (eye[0] - c[0]) * n[0] + (eye[1] - c[1]) * n[1] + (eye[2] - c[2]) * n[2] > 0;
    });
    for (const [ax, , idx] of front) items.push({ kind: 'face', pts: idx.map((i) => P(corner(b, i))), shade: ax === 1 ? 0 : ax === 0 ? 1 : 2 });
    const seen = new Set();
    for (const [, , idx] of front){
      for (let k = 0; k < 4; k++){
        const i = idx[k], j = idx[(k + 1) % 4], key = Math.min(i, j) + '-' + Math.max(i, j);
        if (seen.has(key)) continue;
        seen.add(key);
        items.push({ kind: 'ink', a: P(corner(b, i)), b: P(corner(b, j)) });
      }
    }
    const faces = new Set(front.map(([ax, side]) => ax * 2 + side));
    // the pedestal's drawers, on its face toward the viewer: two seams and a pull on each drawer
    if (name === 'ped'){
      const zf = faces.has(5) ? b[5] : faces.has(4) ? b[2] : null;
      if (zf !== null){
        for (const y of [0.47, 0.25]) items.push({ kind: 'detail', a: P([b[0], y, zf]), b: P([b[3], y, zf]) });
        const mx = (b[0] + b[3]) / 2;
        for (const y of [0.6, 0.37, 0.14]) items.push({ kind: 'pull', a: P([mx - 0.07, y, zf]), b: P([mx + 0.07, y, zf]) });
      }
    }
    // the monitor's screen, on its face toward the viewer: a bezel, a header in the desk's colour and a few rows
    if (name === 'mon' && faces.has(5)){
      const z = b[5], i = 0.035, x0 = b[0] + i, x1 = b[3] - i, y0 = b[1] + i, y1 = b[4] - i;
      const R = (u0, v0, u1, v1) => [P([u0, v0, z]), P([u1, v0, z]), P([u1, v1, z]), P([u0, v1, z])];
      items.push({ kind: 'screen', pts: R(x0, y0, x1, y1) });
      items.push({ kind: 'screen-bar', pts: R(x0, y1 - 0.075, x1, y1) });
      for (let k = 0; k < 4; k++){
        const y = y1 - 0.13 - k * 0.07, len = [0.62, 0.48, 0.56, 0.34][k];
        items.push({ kind: 'screen-row', a: P([x0 + 0.06, y, z]), b: P([x0 + 0.06 + len * (x1 - x0 - 0.12), y, z]) });
      }
    }
    // hatching on the side faces of the pedestal and leg (the faces turned from the light)
    if (name === 'ped' || name === 'leg'){
      for (const [ax, side] of front){
        if (ax !== 0) continue;
        const x = side ? b[3] : b[0], h = b[4], d0 = b[2], d1 = b[5], sp = 0.055;
        for (let c = -h + sp / 2; c < d1 - d0; c += sp){
          const u0 = Math.max(c, 0), v0 = Math.max(-c, 0), u1 = Math.min(d1 - d0, h + c), v1 = Math.min(h, d1 - d0 - c);
          if (u1 - u0 < 0.02) continue;
          items.push({ kind: 'hatch', a: P([x, v1, d0 + u1]), b: P([x, v0, d0 + u0]) });
        }
      }
    }
    parts.push({ name, lo: W([b[0], b[1], b[2]]), hi: W([b[3], b[4], b[5]]), items });
  }
  // windows: guides first, then the parts' faces and edges in order, details and hatching after the edges, the
  // screen with the colour
  const all = parts.flatMap((p) => p.items);
  const ink = all.filter((i) => i.kind === 'face' || i.kind === 'ink');
  const late = all.filter((i) => i.kind === 'hatch' || i.kind === 'detail' || i.kind === 'pull');
  gd.forEach((it, k) => { it.s0 = 0.02 * k; it.s1 = it.s0 + 0.12; });
  ink.forEach((it, k) => { it.s0 = 0.14 + (0.5 * k) / ink.length; it.s1 = it.s0 + 0.08; });
  late.forEach((it, k) => { it.s0 = 0.5 + (0.25 * k) / late.length; it.s1 = it.s0 + 0.04; });
  for (const it of all) if (it.kind.startsWith('screen')){ it.s0 = it.kind === 'screen-row' ? 0.9 : 0.84; it.s1 = it.s0 + 0.08; }
  // the shadow: a soft pool under the slab and darker contact where the pedestal and the leg meet the floor
  const foot = (b, g) => [[b[0] - g, 0, b[2] - g], [b[3] + g, 0, b[2] - g], [b[3] + g, 0, b[5] + g], [b[0] - g, 0, b[5] + g]].map(P);
  const shadow = { pool: foot([T[0] + 0.08, 0, T[2] + 0.06, T[3] - 0.02, 0, T[5] - 0.02], 0), contact: [foot(PARTS.ped, 0.03), foot(PARTS.leg, 0.03)] };
  // the stamp: the mark's square mapped onto the desk top (affine from three projected corners)
  const sx = STAMP.x, sz = STAMP.z, s = STAMP.size * 1.5;
  const o = P([sx - s / 2, T[4], sz - s / 2]), ux = P([sx + s / 2, T[4], sz - s / 2]), uy = P([sx - s / 2, T[4], sz + s / 2]);
  const stamp = [(ux[0] - o[0]), (ux[1] - o[1]), (uy[0] - o[0]), (uy[1] - o[1]), o[0], o[1]];
    // line weight: the near desk at full ink, farther desks a little finer, as a draughtsman would
  const weight = Math.min(Math.max(5.2 / Math.hypot(at[0] - eye[0], eye[1], at[1] - eye[2]), 0.55), 1);
  return { guides: gd, pencil, parts, shadow, stamp, tint, eye, weight, proj: cam.proj };
}

const STYLE = {
  ink: '#172d63', guide: '#7ea3db', hatch: '#4a5f8c', paper: '#fbf7ee', shades: ['#fbf7ee', '#eef0ee', '#e2e7ea'],
  screen: '#fffdf6', shadow: '#172d63', shadowAlpha: [0.07, 0.16], slug: 'happytohelp', href: null, tintAlpha: [0.75, 0.45],
  pencil: false, pencilAlpha: 0.5,
};
let filterId = 0;

// render desks into one SVG group, hidden lines removed across all of them. Returns one controller per desk:
// set(p) and head() (the newest growing stroke's end, SVG coordinates)
export function renderScene(g, drawings, opts = []){
  const styles = drawings.map((_, i) => ({ ...STYLE, ...(opts[i] || {}) }));
  const ctl = drawings.map(() => ({ nodes: [], tints: [], shadows: [], img: null, pencil: [] }));
  const guideG = el('g', { class: 'persp-guides' }, g);
  const blur = `persp-soft-${++filterId}`;
  const defs = el('defs', {}, g);
  const f = el('filter', { id: blur, x: '-20%', y: '-20%', width: '140%', height: '140%' }, defs);
  el('feGaussianBlur', { stdDeviation: 3 }, f);
  const shadowG = el('g', { class: 'persp-shadows', filter: `url(#${blur})` }, g);
  const line = (it, col, w, op, parent, i) => {
    const n = el('line', { x1: it.a[0], y1: it.a[1], x2: it.a[0], y2: it.a[1], stroke: col, 'stroke-width': w, 'stroke-linecap': 'round', opacity: op, visibility: 'hidden' }, parent);
    ctl[i].nodes.push({ it, n });
  };
  drawings.forEach((d, i) => {
    const st = styles[i];
    for (const it of d.guides) line(it, st.guide, 1, 0.7, guideG, i);
    if (st.pencil) for (const it of d.pencil){
      const n = el('line', { x1: it.a[0], y1: it.a[1], x2: it.a[0], y2: it.a[1], stroke: st.guide, 'stroke-width': 0.9, 'stroke-linecap': 'round', opacity: st.pencilAlpha, visibility: 'hidden' }, guideG);
      ctl[i].pencil.push({ it, n });
    }
    const poly = (pts) => el('polygon', { points: pts.map((p) => p.join(',')).join(' '), fill: st.shadow, opacity: 0 }, shadowG);
    ctl[i].shadows.push({ n: poly(d.shadow.pool), a: st.shadowAlpha[0] }, ...d.shadow.contact.map((c) => ({ n: poly(c), a: st.shadowAlpha[1] })));
  });
  // every part of every desk, back to front
  const boxes = drawings.flatMap((d, i) => d.parts.map((p) => ({ ...p, desk: i })));
  const eye = drawings[0].eye;
  for (const bx of occlusionOrder(boxes, eye, drawings[0].proj)){
    const i = bx.desk, st = styles[i], d = drawings[i], pg = el('g', {}, g), k = d.weight;
    for (const it of bx.items){
      const pts = it.pts && it.pts.map((p) => p.join(',')).join(' ');
      if (it.kind === 'face'){
        const n = el('polygon', { points: pts, fill: st.shades[it.shade] || st.paper, opacity: 0 }, pg);
        const t = el('polygon', { points: pts, fill: d.tint, opacity: 0 }, pg);
        ctl[i].tints.push({ n: t, shade: it.shade });
        ctl[i].nodes.push({ it, n, face: true });
      } else if (it.kind === 'screen' || it.kind === 'screen-bar'){
        const n = el('polygon', { points: pts, fill: it.kind === 'screen' ? st.screen : d.tint, opacity: 0, stroke: st.ink, 'stroke-width': it.kind === 'screen' ? 0.8 : 0, 'stroke-opacity': 0.5 }, pg);
        ctl[i].nodes.push({ it, n, fade: true });
      } else if (it.kind === 'screen-row') line(it, st.hatch, 1.6 * k, 0.55, pg, i);
      else if (it.kind === 'pull') line(it, st.ink, 2.6 * k, 1, pg, i);
      else if (it.kind === 'detail') line(it, st.ink, 1.3 * k, 0.85, pg, i);
      else line(it, it.kind === 'hatch' ? st.hatch : st.ink, it.kind === 'ink' ? 2.2 * k : Math.max(0.7, k), 1, pg, i);
    }
    if (bx.name === 'top'){
      const [a, b, c, dd, e, ff] = d.stamp;
      ctl[i].img = el('image', { href: st.href || `/marks/${st.slug}.svg`, width: 1, height: 1, transform: `matrix(${a} ${b} ${c} ${dd} ${e} ${ff})`, opacity: 0 }, pg);
    }
  }
  return ctl.map((c, i) => {
    let head = null;
    const ta = styles[i].tintAlpha;
    function set(p){
      head = null;
      for (const { it, n, face, fade } of c.nodes){
        if (face){ n.setAttribute('opacity', p >= it.s0 ? 1 : 0); continue; }
        if (fade){ n.setAttribute('opacity', clamp((p - it.s0) / (it.s1 - it.s0))); continue; }
        const f = clamp((p - it.s0) / (it.s1 - it.s0));
        const x = it.a[0] + (it.b[0] - it.a[0]) * f, y = it.a[1] + (it.b[1] - it.a[1]) * f;
        n.setAttribute('x2', x); n.setAttribute('y2', y);
        n.setAttribute('visibility', f > 0 ? 'visible' : 'hidden');
        if (f > 0 && f < 1 && it.kind !== 'hatch' && !it.kind.startsWith('screen')) head = [x, y];
      }
      c.img.setAttribute('opacity', clamp((p - 0.78) / 0.06));
      const col = clamp((p - 0.84) / 0.14);
      for (const t of c.tints) t.n.setAttribute('opacity', col * (t.shade === 0 ? ta[0] : ta[1]));
      const sh = clamp((p - 0.3) / 0.4);
      for (const s of c.shadows) s.n.setAttribute('opacity', sh * s.a);
    }
    // the under-drawing, 0 bare .. 1 laid; its newest line's end is the head while it grows
    let sketchHead = null;
    function sketch(q){
      sketchHead = null;
      for (const { it, n } of c.pencil){
        const f = clamp((q - it.s0) / (it.s1 - it.s0));
        const x = it.a[0] + (it.b[0] - it.a[0]) * f, y = it.a[1] + (it.b[1] - it.a[1]) * f;
        n.setAttribute('x2', x); n.setAttribute('y2', y);
        n.setAttribute('visibility', f > 0 ? 'visible' : 'hidden');
        if (f > 0 && f < 1) sketchHead = [x, y];
      }
    }
    return { set, sketch, head: () => head, sketchHead: () => sketchHead };
  });
}
