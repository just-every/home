// The story as a function of t, the page's position in beats (0 the landing, 1 "Unfold it.", 2 "Under every fold",
// 3 "Change any of it.", 4 "All this work folds down", 5 the close). Each part of the paper gets a target from it;
// the springs make the paper's own motion.
import { smooth, lerp } from './spring.js';
import { ORDERS } from './layout.js';

// how open the folds of each order are: the outer folds open first on the way in, close last on the way out
const OPEN = [[0.35, 0.78], [0.62, 1.05], [0.98, 1.34], [1.14, 1.5], [1.3, 1.66]];
const CLOSE = [[4.62, 4.84], [4.52, 4.74], [4.42, 4.64], [4.32, 4.54], [4.22, 4.44]];
// at the close the same sheet opens flat once more (no pop-ups now) as the form picks it up, to be folded into a plane;
// caught: how far the close has carried the sheet from where it folded to its place above the form (letter.js)
const REOPEN = [[0.05, 0.45], [0.12, 0.52], [0.19, 0.59], [0.26, 0.66], [0.33, 0.73]];
export function foldOpen(t, caught = 0) {
  const out = new Array(ORDERS);
  for (let k = 0; k < ORDERS; k++) {
    out[k] = Math.max(smooth(OPEN[k][0], OPEN[k][1], t) * (1 - smooth(CLOSE[k][0], CLOSE[k][1], t)), smooth(REOPEN[k][0], REOPEN[k][1], caught));
  }
  return out;
}

// the departments: up in a wave once the sheet is open; folded shut for "Under every fold", then lifted one by one
// (or by the visitor); up for "Change any of it."; shut again before the sheet folds
export function lidOpen(t, l, delay) {
  if (t < 2.05) return smooth(1.62 + delay, 1.86 + delay, t);
  if (t < 3) {
    const shut = 1 - smooth(2.05, 2.22, t);
    const seq = smooth(2.42 + l.i * 0.055, 2.5 + l.i * 0.055, t);
    return Math.max(shut, seq, l.user ? 1 : 0);
  }
  return 1 - smooth(4.0 + delay * 0.5, 4.16 + delay * 0.5, t);
}

// the pop-ups outside the departments (the tower, the skyline, your desk)
export function riseOpen(t, delay) {
  return smooth(1.6 + delay, 1.84 + delay, t) * (1 - smooth(4.02 + delay * 0.5, 4.18 + delay * 0.5, t));
}

// the camera: where it looks, how far, how steep (degrees from straight down), turned how far round, and where on
// screen the target sits (fraction of the height below the centre). m: what changes on a tall (phone) screen, which
// sees a narrow slice of the paper, so each of its frames is composed on its own.
let portrait = false;
export function setPortrait(p) { portrait = p; }
const KEYS = [
  { t: 0.0, at: [-0.8, 0.08, 1.1], dist: 3.5, polar: 54, az: -9, anchor: 0.26, m: { dist: 5.4, az: -4, anchor: 0.2 } },
  { t: 0.75, at: [-0.8, 0.0, 0.55], dist: 8.4, polar: 52, az: -4, anchor: 0.25 },
  { t: 1.35, at: [0.0, 0.0, 0.2], dist: 8.6, polar: 58, az: -3, anchor: 0.12 },
  // (every desktop frame keeps the whole sheet across, so no card is cut by the window's edge; the phone, which
  // sees a slice, centres it so the sheet runs off both sides alike)
  { t: 1.75, at: [0.0, 0.3, 0.12], dist: 8.5, polar: 60, az: -4, anchor: 0.05, m: { at: [0.0, 0.3, 0.05], dist: 4.4, polar: 64, az: -3, anchor: -0.1 } },
  { t: 2.05, at: [0.0, 0.3, 0.15], dist: 8.5, polar: 60, az: -5, anchor: 0.05, m: { at: [0.0, 0.3, 0.1], dist: 4.4, polar: 64, az: -4, anchor: -0.1 } },
  { t: 2.35, at: [0.0, 0.1, 0.1], dist: 8.5, polar: 50, az: -3, anchor: 0.13, m: { at: [0.0, 0.1, 0.0], dist: 4.8, polar: 50, az: -3, anchor: -0.04 } },
  { t: 2.95, at: [0.05, 0.1, 0.05], dist: 8.5, polar: 52, az: 4, anchor: 0.13, m: { at: [0.0, 0.1, 0.0], dist: 4.8, polar: 52, az: 3, anchor: 0.02 } },
  // (the phone sees the middle two panels close up, from steeper, so the plan fills the screen: one crease to drag)
  { t: 3.2, at: [0.0, 0.0, 0.1], dist: 8.5, polar: 30, az: 0, anchor: 0.16, m: { at: [0.0, 0.0, 0.35], dist: 5.0, polar: 38, anchor: 0.06 } },
  { t: 3.9, at: [0.0, 0.0, 0.1], dist: 8.5, polar: 32, az: 0, anchor: 0.16, m: { at: [0.0, 0.0, 0.35], dist: 5.0, polar: 40, anchor: 0.06 } },
  { t: 4.35, at: [-0.4, 0.0, 0.6], dist: 9.4, polar: 40, az: 0, anchor: 0.22, m: { dist: 10.5, anchor: 0.1 } },
  { t: 4.62, at: [-0.6, 0.05, 0.85], dist: 6.4, polar: 38, az: 0, anchor: 0.2, m: { dist: 6.6, anchor: 0.06 } },
  { t: 4.85, at: [-0.8, 0.12, 1.1], dist: 4.4, polar: 38, az: 0, anchor: 0.07, m: { dist: 3.5, anchor: -0.06 } },
  { t: 5.0, at: [-0.8, 0.12, 1.1], dist: 4.6, polar: 30, az: 0, anchor: 0.1, m: { dist: 3.6, anchor: -0.04 } },
  { t: 5.6, at: [-0.8, 0.12, 1.1], dist: 5.0, polar: 2, az: 0, anchor: 0.16, m: { dist: 5.8, anchor: 0.12 } },
];
// while the arrival holds the company up (the landing and "Unfold it."), the camera runs on the scroll alone: the
// whole plan under the headline, then the whole company standing
const HOLD_KEYS = [
  { t: 0.0, at: [0.0, 0.2, 0.3], dist: 9.0, polar: 58, az: -4, anchor: 0.27, m: { at: [0.1, 0.3, 0.45], dist: 5.6, polar: 56, az: -6, anchor: 0.16 } },
  { t: 0.9, at: [0.0, 0.3, 0.2], dist: 8.4, polar: 62, az: -5, anchor: 0.03, m: { at: [0.0, 0.4, 0.15], dist: 3.8, polar: 67, az: -4, anchor: -0.08 } },
  { t: 1.7, at: [0.0, 0.3, 0.15], dist: 8.5, polar: 60, az: -4, anchor: 0.04, m: { at: [0.0, 0.34, 0.1], dist: 4.3, polar: 64, az: -3, anchor: -0.06 } },
];
function along(all, t) {
  const keys = portrait ? all.map((k) => (k.m ? { ...k, ...k.m } : k)) : all;
  let a = keys[0], b = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) if (t >= keys[i].t && t <= keys[i + 1].t) { a = keys[i]; b = keys[i + 1]; break; }
  if (t > b.t) a = b;
  if (t < a.t) b = a;
  const k = a === b ? 0 : smooth(0, 1, (t - a.t) / (b.t - a.t));
  return mixKeys(a, b, k);
}
export function mixKeys(a, b, k) {
  return {
    at: a.at.map((v, i) => lerp(v, b.at[i], k)),
    dist: lerp(a.dist, b.dist, k), polar: lerp(a.polar, b.polar, k), az: lerp(a.az, b.az, k), anchor: lerp(a.anchor, b.anchor, k),
  };
}
// after a yes: the whole company standing, seen from above the front of the sheet
export const BURST_T = 3.6;
const BURST = [{ t: 0, at: [0.0, 0.1, 0.2], dist: 7.4, polar: 46, az: -4, anchor: 0.12, m: { dist: 6.2, polar: 44, anchor: 0.0 } }];
export const burstCamera = () => along(BURST, 0);
export const cameraAt = (t) => along(KEYS, t);
export const holdCamera = (t) => along(HOLD_KEYS, t);

// how much the camera follows the paper's middle (while the sheet opens, and while it folds back)
export function followAt(t) {
  return smooth(0.3, 0.45, t) * (1 - smooth(1.72, 2.0, t)) + smooth(4.2, 4.35, t) * (1 - smooth(4.9, 5.05, t));
}
