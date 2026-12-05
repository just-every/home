// Where the desks stand and which desk catches which slip. The room is a regular field: the same number of desks a
// side in every row, rows evenly spaced, running away from you down a central aisle until they meet at the vanishing
// point, all on one floor seen through one camera (camera.js), with a slight turn far off. Each desk belongs to one
// tool, and every slip is assigned to one desk so it is painted in that tool's colour and falls into that desk's tray.
import { DESK, TRAY, VIEW } from './config.js';
import { makeCamera } from './camera.js';

const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// the top of a full heap, above the floor
export const HEAP_TOP = DESK.h + 1.5 + TRAY.layers * TRAY.sheet;
const ROW_GAP = 270;                 // front to front, in desk units
export const FAR_DESK = 0.3;         // desks drawn smaller than this (px per unit) use the plain far model

export function layoutDesks(W, H, toolCount) {
  const phone = W < 760;
  // the near row: two desks a side on a laptop, one on a phone, edge to edge across the screen
  // (three a side on a wide screen, so the front desks keep the size they have on a laptop)
  const across = phone ? 1 : W >= 1700 ? 3 : 2, cols = across + (phone ? 1 : 2);
  const aisleF = phone ? 0.14 : 0.62;                                    // the aisle's half width, in desk pitches
  const sFront = W / 2 / (aisleF + across) / DESK.pitch;                  // px per unit at the near row's front
  const sMin = phone ? 0.06 : 0.05;                                       // the last row: where a desk is a few pixels wide
  const horizon = H * VIEW.horizon, eye = (H * VIEW.base - horizon) / sFront, focal = W * VIEW.focal;
  const z0 = focal / sFront, zMax = focal / sMin;
  const rows = Math.floor((zMax - z0) / ROW_GAP) + 1;
  // the far field fades into the paper and turns a little
  const fog = [focal / 0.6, zMax];
  const cam = makeCamera(W, H, { horizon, eye, focal, far: zMax * 1.3, twist0: focal / 0.55, twist1: zMax });
  const zc = (TRAY.z0 + TRAY.z1) / 2;
  const desks = [];
  for (let r = 0; r < rows; r++) {
    const Z = z0 + r * ROW_GAP;
    for (const side of [-1, 1]) {
      for (let j = 0; j < cols; j++) {
        const X = side * (aisleF + j + 0.5) * DESK.pitch, m = -side;     // m: the desk's own +x, toward the aisle
        // a desk wholly off the screen is never drawn
        const inner = cam.project(X + m * DESK.w / 2, 0, Z).x;
        if (side > 0 ? inner > W + 8 : inner < -8) continue;
        const tool = Math.floor(hash(r * 97 + j * 7 + (side + 1) * 31) * toolCount) % toolCount;
        const tray = cam.project(X + m * TRAY.x, DESK.h + TRAY.h * 0.8, Z + zc);
        desks.push({
          X, Z, m, row: r, tool, seed: hash(r * 13.7 + j * 3.1 + side * 71.3), far: focal / Z < FAR_DESK,
          cx: tray.x, trayY: tray.y, s: tray.s, w: TRAY.w * tray.s,
          ndc: cam.ndc(Z + zc - 12),                                     // a slip falls into the tray: behind its front wall
        });
      }
    }
  }
  const sNear = Math.max(...desks.map((d) => d.s));   // the near row's scale at its trays: the slips' size reference
  for (const d of desks) d.depth = Math.sqrt(Math.min(1, d.s / sNear));   // 0 far .. 1 near
  // the highest a desk shows on the screen (where the fog is half way): copy without a card stays above this line
  const sky = cam.project(0, HEAP_TOP, (fog[0] + fog[1]) / 2).y;
  return { desks, rows, z0, rowGap: ROW_GAP, cols, aisleF, sNear, cam, sky, fog };
}

// one entry per slip: its desk and its own random numbers
export function seedSlips(count, layout, toolCount, rand = Math.random) {
  const { desks } = layout;
  const cum = new Float64Array(desks.length);
  let total = 0;
  // the rain falls on the desks you can make out, a little more of it per desk the nearer the desk; none falls
  // into the far field where the desks fade into the paper
  desks.forEach((d, i) => { if (d.s > 0.085) total += d.w * Math.pow(d.s / layout.sNear, -0.7); cum[i] = total; });
  const out = [];
  for (let i = 0; i < count; i++) {
    const u = rand() * total;
    let lo = 0, hi = desks.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < u) lo = m + 1; else hi = m; }
    const d = desks[lo];
    const own = rand() < 0.4;   // some slips wear the colour of the desk that catches them, the rest are any tool's
    out.push({ desk: lo, d, col: own ? d.tool : Math.floor(rand() * toolCount), own, landX: d.cx + (rand() - 0.5) * d.w * 0.5, strong: rand() < 0.03, rank: Math.min(0.999, rand() * 0.5 + 0.5 * (1 - Math.pow(d.s / layout.sNear, 0.4))),   // thinning the rain keeps the near, large sheets longest
      ph: rand(), r1: rand(), r2: rand() });
  }
  return out;
}
