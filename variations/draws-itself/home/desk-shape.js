// One desk as a technical drawing: its parts as boxes, and the order its lines are drawn in. Each stroke is a world
// segment with a window [s0, s1] of its desk's build progress (0..1) in which it grows from its first point to its
// second. Kinds: 0 ink, 1 construction (pale blue), 2 hatching.
export const KIND = { INK: 0, GUIDE: 1, HATCH: 2, SCREEN: 3, TRAIL: 4 };

// parts in desk-local metres: [x0, y0, z0, x1, y1, z1]
export const PARTS = {
  top: [-1.0, 0.72, -0.56, 1.0, 0.78, 0.56],
  ped: [0.42, 0.0, -0.5, 0.94, 0.72, 0.5],
  leg: [-0.96, 0.0, -0.5, -0.9, 0.72, 0.5],
  mon: [-0.42, 0.9, -0.44, 0.38, 1.36, -0.4],
  stand: [-0.05, 0.78, -0.44, 0.01, 0.9, -0.4],
};
// where the logo prints on the desk top, and its size
export const STAMP = { x: -0.18, z: 0.1, size: 0.5 };
// the build timeline of one desk (progress units)
export const PHASE = { guide: [0, 0.16], ink: [0.1, 0.64], hatch: [0.56, 0.82], solid: 0.3, stamp: [0.8, 0.88] };

function corner(b, i){ return [i & 1 ? b[3] : b[0], i & 2 ? b[4] : b[1], i & 4 ? b[5] : b[2]]; }

// the 12 edges of a box, verticals first (drawn upward), then the top, then the bottom
function boxEdges(b, { bottom = true, top = true, verticals = true } = {}){
  const e = [];
  if (verticals) for (const i of [0, 1, 4, 5]) e.push([corner(b, i), corner(b, i | 2)]);
  if (top) e.push([corner(b, 2), corner(b, 3)], [corner(b, 3), corner(b, 7)], [corner(b, 7), corner(b, 6)], [corner(b, 6), corner(b, 2)]);
  if (bottom && b[1] > 0.001) e.push([corner(b, 0), corner(b, 1)], [corner(b, 1), corner(b, 5)], [corner(b, 5), corner(b, 4)], [corner(b, 4), corner(b, 0)]);
  return e;
}

// 45 degree hatching on a vertical face: origin o, along u (length a), up (height b), spacing sp
function hatchFace(o, u, a, b, sp, out){
  for (let c = -b + sp * 0.5; c < a; c += sp){
    const u0 = Math.max(c, 0), v0 = Math.max(-c, 0), u1 = Math.min(a, b + c), v1 = Math.min(b, a - c);
    if (u1 - u0 < 0.02) continue;
    // drawn from the upper end down
    out.push([[o[0] + u[0] * u1, o[1] + v1, o[2] + u[2] * u1], [o[0] + u[0] * u0, o[1] + v0, o[2] + u[2] * u0]]);
  }
}

// the strokes of one desk at a level of detail (0 near, 1 middle, 2 far), in desk-local coordinates
export function deskStrokes(lod){
  const guide = [], ink = [], hatch = [];
  const T = PARTS.top;
  // construction: the slab's footprint on the floor, run past its corners, and one rising guide
  const ext = lod === 0 ? 0.7 : 0.4;
  if (lod < 2){
    guide.push([[T[0] - ext, 0, T[2]], [T[3] + ext, 0, T[2]]], [[T[3], 0, T[2] - ext], [T[3], 0, T[5] + ext]],
      [[T[3] + ext, 0, T[5]], [T[0] - ext, 0, T[5]]], [[T[0], 0, T[5] + ext], [T[0], 0, T[2] - ext]]);
    if (lod === 0) guide.push([[T[3], 0, T[5]], [T[3], 1.5, T[5]]], [[T[0], 0, T[5]], [T[0], 1.5, T[5]]]);
  }
  if (lod === 0){
    ink.push(...boxEdges(PARTS.ped, {}), ...boxEdges(PARTS.leg, {}), ...boxEdges(T), ...boxEdges(PARTS.mon), ...boxEdges(PARTS.stand, { bottom: false, top: false }));
    // a drawer line across the pedestal's two long faces
    for (const zf of [PARTS.ped[2], PARTS.ped[5]]) ink.push([[PARTS.ped[0], 0.42, zf], [PARTS.ped[3], 0.42, zf]]);
    const P = PARTS.ped, L = PARTS.leg;
    hatchFace([P[0], 0, P[5]], [1, 0, 0], P[3] - P[0], P[4], 0.06, hatch);
    hatchFace([P[3], 0, P[5]], [0, 0, -1], P[5] - P[2], P[4], 0.06, hatch);
    hatchFace([P[3], 0, P[2]], [-1, 0, 0], P[3] - P[0], P[4], 0.06, hatch);
    hatchFace([P[0], 0, P[2]], [0, 0, 1], P[5] - P[2], P[4], 0.06, hatch);
    hatchFace([L[0], 0, L[5]], [0, 0, -1], L[5] - L[2], L[4], 0.09, hatch);
    hatchFace([L[3], 0, L[2]], [0, 0, 1], L[5] - L[2], L[4], 0.09, hatch);
    // the slab's front band, in short verticals
    for (let x = T[0] + 0.05; x < T[3]; x += 0.07){ hatch.push([[x, T[4], T[5]], [x, T[1], T[5]]], [[-x, T[4], T[2]], [-x, T[1], T[2]]]); }
  } else if (lod === 1){
    ink.push(...boxEdges(PARTS.ped, { bottom: false }), ...boxEdges(T), ...boxEdges(PARTS.mon, { bottom: false }));
    ink.push([[PARTS.leg[0], 0, PARTS.leg[5]], [PARTS.leg[0], 0.72, PARTS.leg[5]]], [[PARTS.leg[3], 0, PARTS.leg[2]], [PARTS.leg[3], 0.72, PARTS.leg[2]]]);
  } else {
    ink.push(...boxEdges(T, { bottom: false, verticals: false }), ...boxEdges(PARTS.ped, { top: false, bottom: false }));
  }
  const out = [];
  const lay = (list, kind, [a, b], dur) => {
    const n = list.length;
    const step = n > 1 ? (b - a - dur) / (n - 1) : 0;
    list.forEach(([p, q], k) => out.push({ p, q, kind, s0: a + k * step, s1: a + k * step + dur }));
  };
  lay(guide, KIND.GUIDE, PHASE.guide, 0.07);
  lay(ink, KIND.INK, PHASE.ink, lod === 0 ? 0.075 : 0.12);
  lay(hatch, KIND.HATCH, PHASE.hatch, 0.035);
  return out;
}
