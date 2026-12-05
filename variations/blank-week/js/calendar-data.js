// The packed week: every block's place on the sheet, its size, its kind, and where it will stream to.
import { CAL, KINDS, STREAM } from './layout.js';

function rng(seed){
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const DURATIONS = [0.25, 0.25, 0.5, 0.5, 0.5, 0.75, 1, 1, 1.5, 2];

// per-instance float rows, K+1 copies of each block (the lead, then the followers that join its stream)
export function buildWeek(perDay){
  const r = rng(20240612);
  const blocks = [];
  for (let d = 0; d < 7; d++){
    const n = Math.round(perDay * (d < 5 ? 1 : d === 5 ? 0.85 : 0.7));
    for (let i = 0; i < n; i++){
      const t0 = r() * (CAL.hours - 0.25), dur = DURATIONS[Math.floor(r() * DURATIONS.length)];
      const frac = 0.34 + r() * 0.66;
      const w = CAL.colW * frac * 0.96, dd = Math.min(dur, CAL.hours - t0) * CAL.hourH * (0.92 + 0.12 * r());
      const x = CAL.x0 + d * CAL.colW + (CAL.colW - w) * r() ;
      const z = CAL.zFar + t0 * CAL.hourH + dd / 2;
      const thick = 0.16 + 0.12 * r();
      blocks.push({
        d, x: x + w / 2, z, w, dd, thick, y: CAL.y + 0.03 + r() * 0.62,
        kind: Math.floor(r() * KINDS.length), r1: r(), r2: r(), r3: r(),
        lane: Math.floor(r() * STREAM.lanes),
        yaw: (r() - 0.5) * 0.12, pitch: 0, roll: 0,
      });
    }
  }
  return blocks;
}
