// The cursor (or a finger) is a hand across the tiles: every move knocks a ripple under it, along the whole stroke.
import { FALL, STILL } from './config.js';

export function attachPointer(world, area = window) {
  if (STILL) return;
  let last = null;
  const radiusPx = () => Math.max(70, Math.min(120, innerWidth * 0.075));

  function knockAt(cx, cy, speedPx) {
    const g = world.ground(cx, cy);
    if (!g) return;
    const set = world.current;
    const r = (radiusPx() + Math.min(speedPx, 140) * 0.6) * world.worldPerPx(g);
    const reach = set.layout.rows[0].dx * 1.9 * set.scaleAt(g.z);   // always a few tiles, however near or far
    set.knock(g.x, g.z, Math.max(reach, r), world.now, 22, FALL.dwell);
  }

  function move(e) {
    world.pointer.x = (e.clientX / innerWidth) * 2 - 1; world.pointer.y = (e.clientY / innerHeight) * 2 - 1;
    if (!world.live) return;
    const p = { x: e.clientX, y: e.clientY };
    if (last) {
      const dx = p.x - last.x, dy = p.y - last.y, dist = Math.hypot(dx, dy);
      const steps = Math.min(8, Math.ceil(dist / 22));
      for (let i = 1; i <= steps; i++) knockAt(last.x + (dx * i) / steps, last.y + (dy * i) / steps, dist);
    } else knockAt(p.x, p.y, 0);
    last = p;
  }
  area.addEventListener('pointermove', move, { passive: true });
  area.addEventListener('pointerdown', (e) => { last = null; if (e.target.closest('button, a, input, form, .no-knock')) return; move(e); }, { passive: true });
  area.addEventListener('pointerleave', () => { last = null; });
  area.addEventListener('pointerup', () => { last = null; });
}

const TRAIL = [[-4.8, 5], [-3.4, 1], [-0.6, -3.2], [3.4, -6.5], [5.2, -11.5], [2.4, -17], [-3.4, -23], [-6.2, -31], [-1.8, -41], [5.4, -52], [3.6, -68], [-3.2, -88], [-1, -110], [1.5, -128]];   // it ends this side of the horizon's crest
function trailAt(u) {   // Catmull-Rom through the points
  const pts = TRAIL, n = pts.length - 1, f = Math.min(n - 1e-6, u * n), i = Math.floor(f), t = f - i;
  const p = (k) => pts[Math.max(0, Math.min(n, k))];
  const c = (a, b, c2, d) => 0.5 * ((2 * b) + (-a + c2) * t + (2 * a - 5 * b + 4 * c2 - d) * t * t + (-a + 3 * b - 3 * c2 + d) * t * t * t);
  return { x: c(p(i - 1)[0], p(i)[0], p(i + 1)[0], p(i + 2)[0]), z: c(p(i - 1)[1], p(i)[1], p(i + 1)[1], p(i + 2)[1]) };
}

// the first seconds: a ghost hand winds a trail out across the field, so a visitor sees the toy before touching it
export function ghostTrail(world, { secs = 3.4, dwell = 22, wide = 2.1, onStep = null, onEnd = null } = {}) {
  const t0 = performance.now();
  let lastU = 0;
  const tick = () => {
    const u = Math.min(1, ((performance.now() - t0) / 1000 / secs));
    const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    const steps = Math.max(1, Math.round((e - lastU) * 90));
    for (let k = 1; k <= steps; k++) {
      const g = trailAt(lastU + ((e - lastU) * k) / steps);
      world.field.knock(g.x, g.z, 1.25 * wide * world.field.scaleAt(g.z), world.now, 22, dwell);
    }
    lastU = e;
    if (onStep) { const g = trailAt(e); onStep(g.x, g.z, u); }
    if (u < 1) requestAnimationFrame(tick); else onEnd?.();
  };
  requestAnimationFrame(tick);
}

// the same trail, already walked: the still frame
export function trailStill(world) {
  for (let k = 0; k <= 160; k++) {
    const g = trailAt(k / 160);
    world.field.knock(g.x, g.z, 1.25 * 2.1 * world.field.scaleAt(g.z), world.now - 3, 22, 1e6);
  }
}
