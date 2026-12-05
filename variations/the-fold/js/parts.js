// The pop-ups, as card parts. Each template returns parts in the pop-up's own frame (base centre at the origin, front
// toward +z): p is the part's base centre, s its size, yaw its turn, c its card colour, st its print (patterns-glsl.js).
import { P } from './patterns-glsl.js';

export const PAPER = '#f8f4eb', KRAFT = '#ead8b4', LEAF = '#b4d3ad', LEAF2 = '#c9dcb0', SEAT = '#cdd7ea', NAVY = '#1c3466';
const part = (p, s, c = PAPER, st = [P.PLAIN, 1, 1, 0], yaw = 0) => ({ p, s, c, st, yaw });
const scaled = (k, parts) => parts.map((q) => ({ ...q, p: q.p.map((v) => v * k), s: q.s.map((v) => v * k) }));

export function desk(tone) {
  const w = 0.17, d = 0.085, h = 0.07;
  return [
    part([0, h, 0], [w, 0.009, d]),
    part([-w / 2 + 0.005, 0, 0], [0.008, h, d * 0.9]),
    part([w / 2 - 0.022, 0, 0], [0.042, h, d * 0.9], PAPER, [P.DRAWERS, 1, 2, 0]),
    part([0, h + 0.009, -d * 0.2], [w * 0.52, 0.058, 0.006], tone, [P.SCREEN, 1, 1, 0]),
    part([0, 0.038, d / 2 + 0.035], [0.05, 0.007, 0.046], SEAT),
    part([0, 0.038, d / 2 + 0.058], [0.05, 0.05, 0.007], SEAT),
  ];
}

// your desk: a drawer pedestal, a lamp, and one sheet waiting on it
export function bigDesk() {
  const w = 0.42, d = 0.2, h = 0.085, top = h + 0.012, px = -w / 2 + 0.06;
  const out = [
    part([0, h, 0], [w, 0.012, d]),
    part([px, 0, 0], [0.1, h, d * 0.9]),
    part([w / 2 - 0.008, 0, 0], [0.012, h, d * 0.9]),
    part([0.03, 0, -d / 2 + 0.01], [w * 0.7, h * 0.8, 0.008]),
    part([0.06, top, 0.02], [0.12, 0.003, 0.085], '#ffffff'),
    part([-0.13, top, -0.05], [0.045, 0.006, 0.045], NAVY),
    part([-0.13, top + 0.006, -0.05], [0.006, 0.075, 0.006], NAVY),
    part([-0.12, top + 0.072, -0.04], [0.06, 0.03, 0.05], '#f3e5b8'),
    part([0, 0.05, d / 2 + 0.06], [0.08, 0.009, 0.07], SEAT),
    part([0, 0.05, d / 2 + 0.095], [0.08, 0.08, 0.009], SEAT),
  ];
  out.push(part([px, 0.004, d * 0.45 + 0.002], [0.086, h - 0.008, 0.004], PAPER, [P.DRAWERS, 1, 3, 0]));
  return out;
}

export function rack(tone, rnd) {
  const w = 0.32, h = 0.3, d = 0.075, out = [
    part([0, 0, -d / 2], [w, h, 0.006], tone, [P.SHELF, 3, 4, 0]),
    part([-w / 2, 0, 0], [0.01, h, d]), part([w / 2, 0, 0], [0.01, h, d]),
  ];
  for (let k = 0; k < 4; k++) out.push(part([0, k * h / 4 + 0.004, 0], [w, 0.008, d]));
  for (let k = 0; k < 5; k++) {
    const row = Math.floor(rnd() * 3), x = -w / 2 + 0.04 + rnd() * (w - 0.08), s = 0.035 + rnd() * 0.02;
    out.push(part([x, row * h / 4 + 0.012, 0], [s, s * 0.9, s], rnd() > 0.5 ? KRAFT : tone));
  }
  return out;
}

export function tower(w, d, h, tone) {
  const rows = Math.max(3, Math.round(h * 17));
  return [
    part([0, 0, 0], [w, h, d], tone, [P.WINDOWS, Math.max(2, Math.round(w * 22)), rows, 1]),
    // the canopy over the door
    part([0, h / rows * 0.86, d / 2], [Math.min(w * 0.5, 0.07), 0.006, 0.03]),
    part([0, h, 0], [w * 1.08, 0.014, d * 1.08]),
    part([w * 0.15, h + 0.014, -d * 0.1], [w * 0.35, 0.05, d * 0.35]),
  ];
}

export function hq(k = 1) {
  return scaled(k, [
    part([0, 0, 0], [0.36, 0.64, 0.3], PAPER, [P.DOOR, 4, 8, 0]),
    part([-0.3, 0, 0.02], [0.24, 0.4, 0.24], PAPER, [P.WINDOWS, 3, 5, 0]),
    part([0.3, 0, 0.02], [0.24, 0.4, 0.24], PAPER, [P.WINDOWS, 3, 5, 0]),
    part([0, 0.64, 0], [0.39, 0.016, 0.33]),
    part([0, 0.656, 0], [0.2, 0.08, 0.16], PAPER, [P.WINDOWS, 2, 1, 0]),
    part([0, 0.736, 0], [0.008, 0.22, 0.008], NAVY),
    part([0.058, 0.88, 0], [0.11, 0.065, 0.004], NAVY),
    part([0, 0, 0.2], [0.22, 0.02, 0.1]),
    part([0, 0, 0.17], [0.18, 0.04, 0.05]),
  ]);
}

export function tree(tone = LEAF, k = 1) {
  const w = 0.13 * k, h = 0.19 * k;
  return [part([0, 0, 0], [w, h, 0.003], tone, [P.TREE, 1, 1, 0]), part([0, 0, 0], [w, h, 0.003], tone, [P.TREE, 1, 1, 0], Math.PI / 2)];
}

export function board(tone, grid) {
  return [
    part([-0.13, 0, 0], [0.008, 0.06, 0.008]), part([0.13, 0, 0], [0.008, 0.06, 0.008]),
    part([0, 0.05, 0], [0.32, 0.18, 0.008], tone, grid ? [P.GRID, 7, 4, 0] : [P.BOARD, 1, 5, 0]),
  ];
}

export function van(tone) {
  const out = [
    part([-0.03, 0.025, 0], [0.18, 0.11, 0.11], tone, [P.VAN, 1, 1, 0]),
    part([0.095, 0.025, 0], [0.07, 0.075, 0.11], PAPER, [P.WINDOWS, 1, 1, 0]),
    // bumpers
    part([0.132, 0.018, 0], [0.008, 0.016, 0.114], NAVY), part([-0.122, 0.018, 0], [0.008, 0.016, 0.114], NAVY),
  ];
  for (const x of [-0.08, 0.08]) for (const z of [-0.058, 0.058]) out.push(part([x, 0, z], [0.048, 0.048, 0.01], NAVY, [P.WHEEL, 1, 1, 0]));
  return out;
}

export function crates(rnd) {
  const out = [];
  for (let k = 0; k < 5; k++) {
    const s = 0.05 + rnd() * 0.025, lvl = k > 2 ? 1 : 0;
    out.push(part([(k % 3 - 1) * 0.07 + lvl * 0.03, lvl * 0.06, (rnd() - 0.5) * 0.04], [s, s * 0.85, s], KRAFT, [P.PLAIN, 1, 1, 0], rnd() * 0.4));
  }
  return out;
}

export function booth(tone) {
  return [part([0, 0, 0], [0.2, 0.15, 0.16], tone, [P.WINDOWS, 3, 2, 0]), part([0, 0.15, 0], [0.21, 0.01, 0.17])];
}

export function vault(tone) {
  return [part([0, 0, 0], [0.24, 0.17, 0.16], tone, [P.DOOR, 1, 1, 0]), part([0, 0.17, 0], [0.25, 0.012, 0.17])];
}
