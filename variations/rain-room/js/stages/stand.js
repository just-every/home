// Stand anywhere. Tap and a dry spot stays where you tapped; the rain goes round it. Tap a spot again to lift it.
const MAX = 4, NS = 'http://www.w3.org/2000/svg';

export class Stand {
  constructor(el, dir) {
    this.el = el; this.dir = dir;
    this.clearEl = el.querySelector('[data-clear]');
    this.svg = el.querySelector('#rings');
    this.spots = []; this.shown = false; this.seeded = false; this.touched = false;
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('a,button')) return;
      this.touched = true;
      const R = this.dir.pointerR * 0.95;
      const hit = this.spots.findIndex((s) => Math.hypot(s.x - e.clientX, s.y - e.clientY) < s.r);
      if (hit >= 0) { this.spots.splice(hit, 1)[0].ring.remove(); return; }
      this.plant(e.clientX, e.clientY, R);
    });
  }

  plant(x, y, r) {
    if (this.spots.length >= MAX) this.spots.shift().ring.remove();
    const ring = document.createElementNS(NS, 'circle');
    ring.setAttribute('class', 'ring-line spot');
    this.svg.append(ring);
    this.spots.push({ x, y, r, ring, slot: -1 });
    this.spots.forEach((s, i) => { s.slot = i + 1; });
  }

  update(S, dt) {
    S.pointerR = this.dir.pointerR * 0.8;
    if (!this.seeded) {
      this.seeded = true;
      const { W, H } = this.dir, R = this.dir.pointerR * 0.95;
      this.seedTimer = setTimeout(() => { if (!this.touched && this.dir.stage === this) { const h = this.dir.S.home;   // seeded round the words as they are now, never across them
        if (W < 760) { this.plant(Math.max(R, Math.min(W - R, h.x - W * 0.18)), Math.max(R + 90, h.y - 200), R); this.plant(Math.max(R, Math.min(W - R, h.x + W * 0.2)), Math.min(H - R - 60, h.y + 200), R); }
        else { this.plant(W * 0.2, H * 0.34, R); this.plant(W * 0.8, H * 0.62, R); } } }, 1100);
    }
  }

  always(S, dt, active) {
    const c = this.dir.circles;
    for (let i = 1; i <= MAX; i++) {
      const s = this.spots[i - 1];
      if (!s) { c.aim(i, c.c[i].x, c.c[i].y, 0); continue; }
      if (c.c[i].r < 1 && c.c[i].tr < 1) c.place(i, s.x, s.y, 0);
      c.aim(i, s.x, s.y, active ? s.r : 0);
      s.ring.setAttribute('cx', c.c[i].x.toFixed(1)); s.ring.setAttribute('cy', c.c[i].y.toFixed(1)); s.ring.setAttribute('r', Math.max(0, c.c[i].r).toFixed(1));
    }
    if (!active && this.spots.length && this.dir.stage !== this) {
      const b = this.el.getBoundingClientRect();
      if (b.bottom < -200 || b.top > this.dir.H + 200) { this.spots.forEach((s) => s.ring.remove()); this.spots = []; this.touched = false; this.seeded = false; }
    }
  }
}
