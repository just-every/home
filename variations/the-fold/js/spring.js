// A damped spring: the paper's hinges and pop-ups chase their targets with a little overshoot, and bounce off the
// table (lo) and off the stack they fold onto (hi) instead of passing through them.
export class Spring {
  constructor(value = 0, { omega = 10, zeta = 0.5, lo = -Infinity, hi = Infinity, bounce = 0.28 } = {}) {
    this.x = value; this.v = 0; this.target = value;
    this.omega = omega; this.zeta = zeta; this.lo = lo; this.hi = hi; this.bounce = bounce;
  }
  step(dt) {
    // fixed sub-steps keep a stiff spring stable on a slow frame
    const n = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / n, w = this.omega, z = this.zeta;
    for (let i = 0; i < n; i++) {
      const a = w * w * (this.target - this.x) - 2 * z * w * this.v;
      this.v += a * h;
      this.x += this.v * h;
      if (this.x < this.lo) { this.x = this.lo; if (this.v < 0) this.v = -this.v * this.bounce; }
      if (this.x > this.hi) { this.x = this.hi; if (this.v > 0) this.v = -this.v * this.bounce; }
    }
    return this.x;
  }
  snap() { this.x = this.target; this.v = 0; return this.x; }
  get resting() { return Math.abs(this.v) < 1e-3 && Math.abs(this.target - this.x) < 1e-3; }
}

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
