// Copy never rides over the desks or under the header. Every block (a stage's clearing, each approval card, the
// waitlist form) leaves the top of the screen as one piece: as its top reaches the header the whole block fades
// (--edge), headline and buttons together, so nothing is ever sliced. Copy with no card behind it is also masked out
// before it reaches the desks; a card is paper, so it may lie over them.
// At the foot of the page the room itself comes to rest on the footer: the canvas rides up with it, so the last rows
// of desks stand just above the footer instead of being covered by it (shift, which the director adds to the circles).
// Runs every frame, and on scroll for visitors who get the still picture.
const TOP_GONE = -12, TOP_FULL = 56, BOTTOM_FADE = 44;   // px from the header's foot where a block is gone / fully there; fade length above the desks

export class Edges {
  constructor(dir) {
    this.dir = dir;
    this.els = [...document.querySelectorAll('.clear, .hands > li, .rest')];
    this.canvas = document.getElementById('rain');
    this.foot = document.querySelector('.foot-band');
    this.shift = 0;
    this.navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 76;
    addEventListener('scroll', () => this.update(), { passive: true });
    this.update();
  }

  update() {
    const { H, layout } = this.dir;
    const gone = this.navH + TOP_GONE, full = this.navH + TOP_FULL, bottom = layout.sky;
    document.documentElement.style.setProperty('--desk-top', bottom.toFixed(0) + 'px');
    const shift = Math.max(0, Math.round(H - this.foot.getBoundingClientRect().top));
    if (shift !== this.shift) { this.shift = shift; this.canvas.style.transform = shift ? `translateY(${-shift}px)` : ''; }
    for (const el of this.els) {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H) continue;
      // (a form being filled in stays put, wherever it is scrolled)
      const s = el.style, t = el.matches(':focus-within') ? 1 : Math.max(0, Math.min(1, (r.top - gone) / (full - gone)));
      s.setProperty('--edge', (t * t * (3 - 2 * t)).toFixed(3));
      if (el.matches('.rest, .hands > li, [data-card]')) continue;
      // the desk mask lives in the element's own space
      const k = r.height > 1 && el.offsetHeight ? el.offsetHeight / r.height : 1;
      s.setProperty('--yout', ((bottom - BOTTOM_FADE - r.top) * k).toFixed(1) + 'px');
      s.setProperty('--yb', ((bottom - r.top) * k).toFixed(1) + 'px');
    }
  }
}
