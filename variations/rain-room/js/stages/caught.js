// Every drop, caught. Hold anywhere (or scroll into the middle of the stage) and time slows to a crawl; the slips
// nearest you are named: what each one is and which tool's desk is about to catch it.
import { Labels } from './labels.js';

const SLOW = 0.04;
const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Caught {
  constructor(el, dir) {
    this.el = el; this.dir = dir;
    this.clearEl = el.querySelector('[data-clear]');
    this.labels = new Labels(el, dir);
    this.hint = el.querySelector('.hold-hint');
    this.holding = false;
    el.addEventListener('pointerdown', (e) => { if (e.button === 0 || e.pointerType !== 'mouse') this.hold(true); });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(t, () => this.hold(false));
    addEventListener('blur', () => this.hold(false));
    addEventListener('keydown', (e) => { if (e.code === 'Space' && this.near() && !/input|textarea|button|a/i.test(e.target.tagName)) { e.preventDefault(); this.hold(true); } });
    addEventListener('keyup', (e) => { if (e.code === 'Space') this.hold(false); });
  }
  near() { const b = this.el.getBoundingClientRect(); return b.top < 0 && b.bottom > this.dir.H; }
  hold(on) { this.holding = on; this.el.classList.toggle('is-held', on); }

  progress() {
    const b = this.el.getBoundingClientRect();
    return Math.max(0, Math.min(1, -b.top / Math.max(1, b.height - this.dir.H)));
  }

  update(S, dt) {
    const p = this.progress();
    const scrolled = p > 0.28 && p < 0.82;
    const slow = this.holding || scrolled;
    // arriving by scroll, the rain gets a moment at full speed to close the wake the last clearing left (a held
    // press slows it at once)
    this.since = (this.since || 0) + dt;
    const settle = this.holding ? 1 : smoothstep(1.4, 2.6, this.since);
    S.timeScale = slow ? 1 + (SLOW - 1) * settle : 1;
    S.home = { ...S.home, k: Math.min(S.home.k, 0.7) };
    S.noPointer = true;   // the clearing stays round the words: a moving clearing leaves a wake while time crawls
    this.labels.update(slow && this.dir.timeScale < 0.35, S, dt);
    this.hint.classList.toggle('is-on', slow);
  }
  always(S, dt, active) { if (!active) { this.labels.update(false, S, dt); this.since = 0; } }
}
