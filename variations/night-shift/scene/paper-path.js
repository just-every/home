// Paper at your desk: the ramp your lane climbs and the stiff cards queued on it (mirrors laneVert's `yours`
// branch), and the hop a sheet makes into a tray. Heights are metres above your desk top; z is metres from the
// desk's centre along the drum axis (negative: behind the desk, up the lane).
import { W } from './world.js';

const O = W.OWN;
const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
export const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
export const ease = (x) => x * x * (3 - 2 * x);

// the ramp (yourLaneH), relative to the desk top
export function rampH(z){
  const k = smooth(-3.55, -0.65, z);
  return W.LANE_H - W.DESK_TOP * O + (0.012 + W.DESK_TOP * O - W.LANE_H) * k * k * (3 - 2 * k);
}
// a lane sheet's scale at lattice position z as it grows toward your desk, and as drawn (yourScale, before the cut)
export const laneGrow = (z) => 1 + (O - 1) * smooth(-4.0, -1.0, z);
export const laneScale = (z, end = 0) => laneGrow(z) * (1 - smooth(-0.6 - end, -0.35 - end, z));

// A stiff sheet laid over [c - hd, c + hd] on whatever lies under it, f(z): the chord of its ends, lifted until no
// part of it is below f (sampled at nine points, and at `edges` too: where f has a kink, as at a card's edge).
// Returns { h, slope }: its height at c and its rise per metre.
const _f = new Float64Array(9);
export function restOn(c, hd, f, edges = []){
  hd = Math.max(hd, 1e-4);
  for (let j = 0; j < 9; j++) _f[j] = f(c - hd + (2 * hd * j) / 8);
  const slope = (_f[8] - _f[0]) / (2 * hd);
  let lift = 0;
  for (let j = 0; j < 9; j++) lift = Math.max(lift, _f[j] - (_f[0] + slope * (2 * hd * j) / 8));
  for (const e of edges) if (e > c - hd && e < c + hd) lift = Math.max(lift, f(e) - (_f[0] + slope * (e - c + hd)));
  return { h: 0.5 * (_f[0] + _f[8]) + lift, slope };
}

// The cards of your lane's queue by the desk, back to front, for travel u, the queue standing `back`, the landing
// moved back `end`, and sheets past `cut` (lattice z) not drawn. Each rests on the ramp and 3 mm above the card
// behind it where they overlap, as laneVert lays them. { r: lattice z, c: world z, hd, h, slope }
export function queueCards(u, back, end, cut, out = []){
  out.length = 0;
  const sp = W.SHEET_SP;
  let r = -9 + ((((W.Z_START - W.Z0 + u + 9) % sp) + sp) % sp), prev = null;
  for (; r < 1; r += sp){
    const s = laneScale(r, end);               // a card past the cut keeps its place (the waiting sheet takes it)
    const c = r - back, hd = W.SHEET_D / 2 * s, b = prev;
    const k = restOn(c, hd, (z) => {
      const ramp = rampH(z);
      return b && Math.abs(z - b.c) <= b.hd + 1e-9 ? Math.max(ramp, b.h + b.slope * (z - b.c) + 0.003) : ramp;
    }, b && b.hd > 0 ? [b.c + b.hd] : []);
    prev = { r, c, hd, h: k.h, slope: k.slope, shown: s > 0.01 && r <= cut };
    out.push(prev);
  }
  return out;
}
// the near and far edges of the queue's cards (where its top has kinks), into out
export function queueEdges(cards, out = []){
  out.length = 0;
  for (const k of cards) if (k.shown) out.push(k.c - k.hd, k.c + k.hd);
  return out;
}
// the top of the queue over world z, or -Infinity where no card lies
export function queueTop(cards, z){
  let top = -Infinity;
  for (const k of cards) if (k.shown && Math.abs(z - k.c) <= k.hd) top = Math.max(top, k.h + k.slope * (z - k.c));
  return top;
}

// A light hop from a to b (each {x, y, z}) with its top at height `apex`: the sheet lifts before it moves
// across, carries over at the top, and settles straight down into the tray, so it is up before it crosses a wall
// and over the tray floor before it drops below the walls. f in [0, 1]. Writes {x, y, z} into out.
export const across = (f) => { const t = clamp01((f - 0.1) / 0.62); return t * t * t * (t * (t * 6 - 15) + 10); };
export function hop(a, b, apex, f, out){
  const g = across(f);                                         // across: under way once lifted, done at 72%
  const up = Math.sin(0.5 * Math.PI * clamp01(f / 0.38));      // up to the apex
  const down = ease(clamp01((f - 0.62) / 0.38));               // and settling down once across
  out.x = a.x + (b.x - a.x) * g;
  out.z = a.z + (b.z - a.z) * g;
  out.y = a.y + (apex - a.y) * up + (b.y - apex) * down;
  return out;
}
