// The sheet: four panels across, three deep, creased between them. Every panel hosts one part of the company. The
// folded stack sits on the root panel (front, centre left), which is also your desk.
import { DISTRICTS } from '/home/district-data.js';

export const COLS = 4, ROWS = 3, PW = 1.6, PH = 1.1;
export const T = 0.01;      // card thickness
export const U = 0.024;     // the gap between layers of the folded stack (room for the flattened pop-ups)
export const XS0 = [-3.2, -1.6, 0, 1.6, 3.2];
export const ZS0 = [-1.65, -0.55, 0.55, 1.65];
export const ROOT = { c: 1, r: 2 };
export const COVER = { c: 0, r: 0 };   // the panel whose back is on top when folded

const D = Object.fromEntries(DISTRICTS.map((d) => [d.name, d]));
// what stands on each panel, back row first
export const GRID = [
  ['Support', 'Sales', 'Billing', 'Books'],
  ['Hiring', 'hq', 'skyline', 'Status'],
  ['Orders', 'you', 'Team', 'Field service'],
];
export const district = (name) => D[name] || null;
export const isDistrict = (name) => Boolean(D[name]);
export const DISTRICT_NAMES = GRID.flat().filter(isDistrict);

// the department's card: a clean pastel of the kit (lavender, mint, sky, butter, peach, sage…) near its ink's hue.
// tone(name, k): k > 0 mixes it toward the paper (the floor wash), k < 0 deepens it toward the department's ink.
const CARD = {
  Support: '#cfe8da', Sales: '#ddd5f2', Billing: '#f5e3a8', Books: '#dbe8c3', Hiring: '#f2d2dc',
  Status: '#cddff3', Orders: '#f6d8c6', Team: '#c9e6e8', 'Field service': '#f3dfbd',
};
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
export function tone(name, k = 0) {
  const c = rgb(CARD[name]), to = rgb(k >= 0 ? '#f8f4eb' : D[name].ink), a = Math.abs(k);
  return hex(c.map((v, i) => v + (to[i] - v) * a));
}

// hinges: child panel, parent panel, the crease it turns on, which way it folds (s: +1 onto the parent's face, -1 onto
// its back) and how far above the paper the turn is centred (in layers), so the folded stack lies without overlaps.
// Unfolding runs in `order`: the outer folds first.
export const HINGES = [
  { c: 1, r: 1, pc: 1, pr: 2, axis: 'x', line: 2, side: -1, s: +1, h: 3.5, order: 1 },
  { c: 1, r: 0, pc: 1, pr: 1, axis: 'x', line: 1, side: -1, s: -1, h: 0.5, order: 0 },
  ...[0, 1, 2].flatMap((r) => [
    { c: 0, r, pc: 1, pr: r, axis: 'z', line: 1, side: -1, s: +1, h: 1.5, order: 2 },
    { c: 2, r, pc: 1, pr: r, axis: 'z', line: 2, side: +1, s: +1, h: 0.5, order: 4 },
    { c: 3, r, pc: 2, pr: r, axis: 'z', line: 3, side: +1, s: -1, h: 0.5, order: 3 },
  ]),
];
export const ORDERS = 5;
