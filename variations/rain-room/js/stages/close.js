// Step in. The clearing opens round the form. When someone joins, the whole room clears: the rain parts to the
// edges of the screen, hangs there for a breath and comes back.
import { homeOf } from '../director.js';

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Close {
  constructor(el, dir) {
    this.el = el; this.dir = dir;
    this.clearEl = el.querySelector('[data-clear]');
    this.open = 0; this.t = -1;
    this.foot = document.querySelector('.foot-band');
    new MutationObserver(() => { if (el.querySelector('.waitlist-done')) this.play(); }).observe(el, { childList: true, subtree: true });
    // the Review pill is a reviewer's aid: it shows only with ?review=1
    if (new URLSearchParams(location.search).get('review') === '1') document.querySelector('.review')?.removeAttribute('hidden');
    document.querySelector('[data-replay="step-in"]')?.addEventListener('click', () => this.play());
  }
  play() { this.t = 0; }
  update(S) {
    S.pointerR = this.dir.pointerR;
    // the dry field holds the card as much of it as is on screen, so it is never an empty clearing above a card
    S.home = homeOf(this.clearEl, this.dir.W, this.dir.H, this.dir.edges.navH);
  }
  // runs every frame, wherever you are, before the circle is aimed
  before(S, dt) {
    // the rain ends above the footer: it thins away as the footer comes up, and the desks stay to meet it
    const f = this.foot.getBoundingClientRect().top / this.dir.H;
    S.density *= smooth(0.22, 0.78, f);
    if (this.t < 0) return;
    this.t += dt;
    const { W, H } = this.dir, big = Math.hypot(W, H) * 0.62;
    const a = this.t < 1.4 ? this.t / 1.4 : this.t < 5.4 ? 1 : Math.max(0, 1 - (this.t - 5.4) / 2.4);
    const e = a * a * (3 - 2 * a);
    S.noPointer = true; S.mainR = S.home.r + (big - S.home.r) * e;
    S.home = { x: W / 2, y: H * 0.5, r: S.mainR, k: 1 };
    if (this.t > 7.8) this.t = -1;
  }
}
