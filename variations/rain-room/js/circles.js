// The dry circles. Each is a spring-driven centre and radius; its velocity goes to the flow so a moving circle
// pushes the air ahead of it instead of teleporting.
import { CIRCLES } from './config.js';

export class Circles {
  constructor() {
    this.c = Array.from({ length: CIRCLES }, () => ({ x: 0, y: 0, r: 0, vx: 0, vy: 0, tx: 0, ty: 0, tr: 0, k: 1, tk: 1, leak: 0, w: 6, wr: 4 }));
  }
  aim(i, x, y, r, k = 1) { const c = this.c[i]; c.tx = x; c.ty = y; c.tr = r; c.tk = k; }
  // jump (first frame, or a circle that was not there)
  place(i, x, y, r, k = 1) { const c = this.c[i]; c.x = c.tx = x; c.y = c.ty = y; c.r = c.tr = r; c.k = c.tk = k; c.vx = c.vy = 0; }
  update(dt) {
    for (const c of this.c) {
      const w = c.w;
      let ax = w * w * (c.tx - c.x) - 2 * w * c.vx, ay = w * w * (c.ty - c.y) - 2 * w * c.vy;
      c.vx += ax * dt; c.vy += ay * dt;
      const sp = Math.hypot(c.vx, c.vy), cap = 1600;
      if (sp > cap) { c.vx *= cap / sp; c.vy *= cap / sp; }
      c.x += c.vx * dt; c.y += c.vy * dt;
      c.r += (c.tr - c.r) * (1 - Math.exp(-dt * c.wr));
      c.k += (c.tk - c.k) * (1 - Math.exp(-dt * c.wr));
      if (c.tr === 0 && c.r < 1) c.r = 0;
    }
  }
}
