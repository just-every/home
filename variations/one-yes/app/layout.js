// Where the tiles stand. A layout is rows of evenly spaced columns (so a touch can find the tiles under it without
// looking at all of them), plus per-tile scale, tool and yaw. Rows are listed from the camera outward (z falls).
import { TILE } from './config.js';

function hash(a, b) {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function finish(rows, extra = []) {
  const grid = rows.reduce((n, r) => n + r.n, 0);
  const count = grid + extra.length;
  const pos = new Float32Array(count * 4), yaw = new Float32Array(count);
  for (const r of rows) {
    for (let c = 0; c < r.n; c++) {
      const i = r.start + c;
      const j = r.jitter || 0, i4 = i * 4;
      pos.set([r.x0 + c * r.dx + (hash(i, 7) - 0.5) * j * r.dx, r.z + (hash(i, 13) - 0.5) * j * r.dz, r.scale, r.mark(c)], i4);
    }
  }
  extra.forEach((e, k) => { pos.set([e.x, e.z, e.scale ?? 1, e.mark], (grid + k) * 4); yaw[grid + k] = e.yaw || 0; });
  return { rows, count, grid, pos, yaw, rowZ: Float32Array.from(rows, (r) => r.z) };
}

// the hero field: rows of tiles from just in front of the camera to a long way off. Out beyond the near zone the
// tiles (and the gaps between them) grow with distance, so every row stays a few pixels tall all the way to the
// horizon, and the count stays in the tens of thousands.
export function fieldLayout({ density = 1 } = {}) {
  const { GX, GZ } = TILE;
  const rows = [];
  let z = 6, scale = 1, start = 0, ri = 0;
  while (z > -230) {
    const dcam = 15 - z;
    const half = Math.max(30, 0.88 * dcam);
    const dx = (GX * scale * (z < -75 ? 0.62 : 1)) / density;   // a finer grain toward the horizon
    const n = Math.floor((2 * half) / dx);
    const rr = ri, dz = (GZ * scale) / density;
    rows.push({ z, scale, dx, dz, n, start, x0: -((n - 1) * dx) / 2 + (ri % 2 ? dx / 2 : 0), jitter: Math.min(0.9, 0.12 + dcam / 220),
      mark: (c) => Math.floor(hash(Math.floor(c / (3 * density) + (rr % 2 ? 1 : 0)), Math.floor(rr / (2 * density))) * 35) });
    start += n;
    z -= dz; ri++;
    if (z < -75) scale *= 1.011;
  }
  return finish(rows);
}

// the thirty-five lanes: one column per tool, a spine across the front that one push runs along
// the tiles are drawn a little smaller than the field's so neighbours in a lane never touch (a gap of a few pixels)
export function chainLayout({ lanes = 35, depth = 32, dx = 0.74, dz = 0.42, scale = 0.84 } = {}) {
  const rows = [];
  for (let j = 0; j < depth; j++) {
    rows.push({ z: 8 - j * dz, scale, dx, dz, x0: -((lanes - 1) * dx) / 2, n: lanes, start: j * lanes, mark: (c) => c });
  }
  const spine = [];
  for (let k = 0; k < lanes; k++) spine.push({ x: -((lanes - 1) * dx) / 2 + k * dx, z: 9.7, scale: scale * 0.92, mark: k });
  return finish(rows, spine);
}

// all the tiles whose row lies within [zLo, zHi]: [first, last] row indices
export function rowRange(layout, zLo, zHi) {
  const rz = layout.rowZ;   // descending
  let lo = 0, hi = rz.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (rz[m] > zHi) lo = m + 1; else hi = m; }
  const first = lo;
  lo = first; hi = rz.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (rz[m] >= zLo) lo = m + 1; else hi = m; }
  return [first, lo - 1];
}

// a few single tiles at chosen places (the decisions that wait): each is its own row
export function pointsLayout(points) {
  const rows = points.map((p, i) => ({ z: p.z, scale: p.scale, dx: 1, dz: 1, n: 1, start: i, x0: p.x, mark: () => p.mark }));
  return finish(rows);
}
