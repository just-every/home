// One desk as real geometry, built once and drawn instanced: a slab top over a closed cream body with a pedestal of
// drawers on its outer side and a name plate across its front, standing on four small feet; a wooden in-tray in its
// department's colour on top with the heap of sheets it has caught (one box per sheet, so the heap can grow); and a
// few things people keep on a desk (a monitor, a plant, a mug, a pencil cup, books). Drawn as the desk left of the
// aisle (+x toward the aisle, front at z = 0, floor at y = 0); the shader mirrors the ones on the right.
// Only the faces the camera can see are built: fronts, tops and both sides (never backs or undersides).
import * as THREE from 'three';
import { DESK, TRAY } from './config.js';

// parts from CUP on are props: each desk keeps only some of them (its mask, by PROP id)
export const PART = { BODY: 0, DRAWER: 1, PULL: 2, PANEL: 3, PLATE: 4, TRAY: 5, SHEET: 6, SLAB: 7, FOOT: 8, CUP: 9, PENCIL: 10, BOOK: 11, MUG: 12, INSIDE: 13, MONITOR: 14, POT: 15, LEAF: 16 };
export const PROP = { CUP: 1, BOOKS: 2, MUG: 3, MONITOR: 4, PLANT: 5 };
// the plate across the desk's front, in desk units (tools.js prints the plates to the same proportions)
export const PLATE = { x0: -38, x1: 86, y0: 20, y1: 58 };
const ALL = 15;   // edge bits: 1 u = 0, 2 u = w, 4 v = 0, 8 v = h
const hash = (n) => { const x = Math.sin(n * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x); };

function builder() {
  const b = { pos: [], nor: [], uv: [], meta: [], idx: [] };
  // one quad: corners in order, its normal, its own face coordinates (u, v at each corner) and size
  b.quad = (c, n, uvs, w, h, meta) => {
    const i0 = b.pos.length / 3;
    c.forEach((p, k) => { b.pos.push(p[0], p[1], p[2]); b.nor.push(n[0], n[1], n[2]); b.uv.push(uvs[k][0], uvs[k][1], w, h); b.meta.push(...meta); });
    b.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  };
  return b;
}

// an axis-aligned box (front, top, left and right faces), optionally carried through a transform (a function on
// [x, y, z] points and normals)
function box(b, x0, x1, y0, y1, z0, z1, part, opt = {}) {
  const meta = [part, opt.id || 0, opt.edges ?? ALL, opt.tone || 0];
  const T = opt.t || ((p) => p), R = opt.r || ((n) => n);
  const q = (c, n, uvs, w, h) => b.quad(c.map(T), R(n), uvs, w, h, meta);
  const W = x1 - x0, Hh = y1 - y0, D = z1 - z0;
  if (!opt.noFront) q([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1], [[0, 0], [W, 0], [W, Hh], [0, Hh]], W, Hh);
  if (!opt.noTop) q([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], [[0, 0], [W, 0], [W, D], [0, D]], W, D);
  q([[x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]], [-1, 0, 0], [[D, 0], [0, 0], [0, Hh], [D, Hh]], D, Hh);
  q([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0], [[0, 0], [D, 0], [D, Hh], [0, Hh]], D, Hh);
}

// an upright cylinder (n sides, no seams inked: its outline comes from the silhouette in the shader) with a cap
function cylinder(b, cx, cz, r, y0, y1, part, id, cap, n = 14) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
    const p0 = [cx + r * Math.cos(a0), cz + r * Math.sin(a0)], p1 = [cx + r * Math.cos(a1), cz + r * Math.sin(a1)];
    const fw = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), h = y1 - y0;
    b.quad([[p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]]], [Math.cos(am), 0, Math.sin(am)],
      [[0, 0], [fw, 0], [fw, h], [0, h]], fw, h, [part, id, 8, 0]);
  }
  // the cap: a fan whose v is the distance in from the rim, so the rim is inked like an edge
  const yc = y1 - (cap.sink || 0);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    const i0 = b.pos.length / 3;
    const pts = [[cx, yc, cz, r], [cx + r * Math.cos(a0), yc, cz + r * Math.sin(a0), 0], [cx + r * Math.cos(a1), yc, cz + r * Math.sin(a1), 0]];
    for (const p of pts) { b.pos.push(p[0], p[1], p[2]); b.nor.push(0, 1, 0); b.uv.push(5, p[3], 10, 99); b.meta.push(cap.part, id, 4, 0); }
    b.idx.push(i0, i0 + 2, i0 + 1);
  }
}

// rotate about the vertical through (px, pz), then tip by small pitch (about x) and roll (about z) round (px, py, pz)
const turn = (px, py, pz, yaw, pitch = 0, roll = 0) => {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'));
  const v = new THREE.Vector3();
  return {
    t: (p) => { v.set(p[0] - px, p[1] - py, p[2] - pz).applyMatrix4(m); return [v.x + px, v.y + py, v.z + pz]; },
    r: (n) => { v.set(n[0], n[1], n[2]).transformDirection(m); return [v.x, v.y, v.z]; },
  };
};

// far: the plain model for desks a few dozen pixels wide (top, legs, panel and plate, a thin heap), with nothing too
// small to see
// far: the plain model for desks a few dozen pixels wide (top, body, plate, tray and a thin heap), with nothing too
// small to see
export function buildDesk({ far = false } = {}) {
  const b = builder();
  const { w, d, h, top } = DESK, hw = w / 2, ty = h - top;
  // the top: a slab with a little overhang
  box(b, -hw, hw, ty, h, -3, d, PART.SLAB);
  // the body: a pedestal of drawers on the outer side, a panel carrying the plate across the rest, on four feet
  box(b, -90, -42, 8, ty, 1, d - 6, PART.BODY);
  box(b, -42, 90, 11, ty, 2.5, d - 6, PART.PANEL);
  for (const x of [-90, 82]) for (const z of [2, d - 14]) box(b, x, x + 8, 0, 8, z, z + 8, PART.FOOT, { edges: 0 });
  if (!far) {
    for (const [y0, y1] of [[10.5, 28.5], [30.5, 48.5], [50.5, 67.5]]) {
      box(b, -87.5, -44.5, y0, y1, 0, 1, PART.DRAWER);
      box(b, -73, -59, (y0 + y1) / 2 - 1.1, (y0 + y1) / 2 + 1.1, -1.4, 0, PART.PULL);
    }
  }
  box(b, PLATE.x0, PLATE.x1, PLATE.y0, PLATE.y1, 1.6, 2.5, PART.PLATE, { edges: 0 });

  // the in-tray: a floor, a low front lip with a scoop cut in it (the shader cuts it), a back and two sides
  const tx0 = TRAY.x - TRAY.w / 2, tx1 = TRAY.x + TRAY.w / 2, { z0, z1 } = TRAY, ry = h + TRAY.h, T = 4;
  box(b, tx0, tx1, h, h + 2, z0, z1, PART.TRAY, { noFront: true });
  box(b, tx0, tx1, h, h + 12, z0, z0 + T, PART.TRAY, { id: 1 });
  box(b, tx0, tx1, h + 2, ry, z1 - T, z1, PART.TRAY, { id: 2 });
  box(b, tx0, tx0 + T, h + 2, ry, z0 + T, z1 - T, PART.TRAY, { id: 3, noFront: true });
  box(b, tx1 - T, tx1, h + 2, ry, z0 + T, z1 - T, PART.TRAY, { id: 3, noFront: true });

  // the heap: one sheet per layer, each a little more askew than the one under it
  const cx = TRAY.x, cz = (z0 + z1) / 2;
  for (let L = 0; L < TRAY.layers; L++) {
    if (far && L % 3 && L !== TRAY.layers - 1) continue;
    const y0 = h + 2 + L * TRAY.sheet, k = 0.35 + L / TRAY.layers;
    const up = Math.max(0, L - 6) / (TRAY.layers - 6);                  // above the rim the heap gets messier
    const ox = (hash(L) - 0.5) * (6 * k + 10 * up), oz = (hash(L + 40) - 0.5) * (4 * k + 6 * up);
    const yaw = (hash(L + 80) - 0.5) * (0.26 * k + 0.5 * up), pitch = (hash(L + 120) - 0.5) * (0.04 + 0.16 * up), roll = (hash(L + 160) - 0.5) * (0.05 + 0.2 * up);
    const sw = 41 - 4 * hash(L + 200), sd = 24 - 3 * hash(L + 240);
    box(b, cx + ox - sw, cx + ox + sw, y0, y0 + TRAY.sheet * 0.86, cz + oz - sd, cz + oz + sd, PART.SHEET,
      { id: L, edges: ALL, ...turn(cx + ox, y0, cz + oz, yaw, pitch, roll) });
  }

  if (!far) addProps(b, h);
  return geometry(b);
}

// what people keep on a desk: a pencil cup with pencils, two books, a mug, a monitor, a plant
function addProps(b, h) {
  // a pencil cup with three pencils
  cylinder(b, -62, 40, 7.5, h, h + 17, PART.CUP, PROP.CUP, { part: PART.INSIDE, sink: 1.2 });
  [[-0.32, 0.18, 0], [0.12, -0.22, 1], [0.3, 0.25, 2]].forEach(([rz, rx, k]) => {
    box(b, -63.2 + k * 1.6, -61.2 + k * 1.6, h + 4, h + 31 - k * 3, 39 + k, 41 + k, PART.PENCIL, { id: PROP.CUP, tone: k, ...turn(-62, h + 4, 40, 0.4 * k, rx, rz) });
  });
  // two books, one on the other
  box(b, -90, -48, h, h + 5.5, 52, 82, PART.BOOK, { id: PROP.BOOKS, tone: 0, ...turn(-69, h, 67, 0.1) });
  box(b, -86, -52, h + 5.5, h + 10, 55, 80, PART.BOOK, { id: PROP.BOOKS, tone: 1, ...turn(-69, h, 67, -0.12) });
  // a mug with its handle
  cylinder(b, -66, 20, 6.5, h, h + 11, PART.MUG, PROP.MUG, { part: PART.INSIDE, sink: 2 });
  box(b, -75.5, -72.5, h + 3, h + 9, 18.5, 21.5, PART.MUG, { id: PROP.MUG });
  // a monitor at the back, turned a little toward its owner
  const mon = turn(-70, h, 80, 0.12);
  box(b, -80, -60, h, h + 1.5, 73, 87, PART.MONITOR, { id: PROP.MONITOR, ...mon });
  box(b, -72, -68, h + 1.5, h + 9, 80, 83, PART.MONITOR, { id: PROP.MONITOR, ...mon });
  box(b, -92, -48, h + 9, h + 40, 76, 79.5, PART.MONITOR, { id: PROP.MONITOR, tone: 1, ...mon });
  // a plant on the aisle side: a pot and a few broad leaves
  cylinder(b, 80, 72, 6.5, h, h + 10, PART.POT, PROP.PLANT, { part: PART.INSIDE, sink: 1.5 });
  [[-0.5, 0.35], [0.4, 0.4], [0.05, -0.15], [-1.0, -0.2], [0.95, -0.25]].forEach(([yaw, lean], i) => {
    box(b, 75.5, 84.5, h + 8, h + 25 - (i % 2) * 4, 71.6, 72.4, PART.LEAF, { id: PROP.PLANT, tone: i, ...turn(80, h + 8, 72, yaw, 0, lean) });
  });
}

function geometry(b) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
  g.setAttribute('aUV', new THREE.Float32BufferAttribute(b.uv, 4));
  g.setAttribute('aMeta', new THREE.Float32BufferAttribute(b.meta, 4));
  g.setIndex(b.idx);
  return g;
}
