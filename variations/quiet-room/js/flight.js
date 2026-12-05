// How one piece of the pile leaves, as a pure function of the throw's clock: a pull back (the weight of it),
// a lift, a long curve down into the room, shrinking as it arrives. The same function, run backwards, brings it home.
import { rng } from './crowd-data.js';

const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const smooth = (x) => x * x * (3 - 2 * x);

// give every item its journey: when it leaves (rippling out from the switch), how long it takes, where it lands
export function planFlights(items, W, H, from){
  const r = rng(23);
  let maxD = 1;
  for (const it of items) maxD = Math.max(maxD, Math.hypot(it.x - from.x, it.y - from.y));
  for (const it of items){
    const d = Math.hypot(it.x - from.x, it.y - from.y) / maxD;
    it.delay = 0.04 + d * 0.38 + r() * 0.07;
    it.dur = 0.72 + r() * 0.2;
    // the desks run along the bottom of the room: land among them, drawn in toward the middle
    const lx = W * Math.min(Math.max(0.5 + (it.x / W - 0.5) * 0.74 + (r() - 0.5) * 0.08, 0.05), 0.95), ly = H * (0.78 + r() * 0.17);
    it.tx = lx; it.ty = ly;
    const side = it.x < W / 2 ? -1 : 1;
    // a lift, then one long sweep down into the room: the streams bundle on the way instead of looping
    it.c1x = it.x + side * W * (0.03 + r() * 0.05); it.c1y = Math.max(it.y - H * (0.1 + r() * 0.12), -20);
    it.c2x = lx + side * W * (0.05 + r() * 0.07); it.c2y = ly - H * (0.18 + r() * 0.14);
    it.spin = (r() < 0.5 ? -1 : 1) * (160 + r() * 380);
    it.flip = 1.5 + r() * 3;
  }
  return maxD;
}

// total time the throw takes
export function throwLength(items){ return items.reduce((m, it) => Math.max(m, it.delay + it.dur), 0); }

function bez(a, b, c, d, t){ const m = 1 - t; return m * m * m * a + 3 * m * m * t * b + 3 * m * t * t * c + t * t * t * d; }

// u: 0 (on the pile) to 1 (landed). Returns the item's pose in the shared scratch object.
const P = { x: 0, y: 0, rot: 0, s: 1, sx: 1, o: 1, u: 0 };
export function poseAt(it, u){
  P.u = u;
  if (u <= 0){ P.x = it.x; P.y = it.y; P.rot = it.rot; P.s = 1; P.sx = 1; P.o = 1; return P; }
  // the pull back, then the lift: a dip against the way it is going, before it goes
  const e = smooth(u) - 0.055 * Math.sin(Math.PI * clamp(u / 0.22)) * (1 - u);
  P.x = bez(it.x, it.c1x, it.c2x, it.tx, e);
  P.y = bez(it.y, it.c1y, it.c2y, it.ty, e);
  P.rot = it.rot + it.spin * smooth(clamp(u * 1.1));
  P.sx = it.kind === 'tab' ? 1 : 0.3 + 0.7 * Math.abs(Math.cos(it.flip * Math.PI * u));
  P.s = (1 + 0.14 * Math.sin(Math.PI * clamp(u * 2.4))) * (1 - 0.9 * smooth(clamp((u - 0.5) / 0.5)));
  P.o = 1 - smooth(clamp((u - 0.72) / 0.28));
  return P;
}
export const ease = { clamp, smooth };
