// Where the visitor's finger or cursor is, and whether it has moved lately. A touch keeps reporting while the page
// scrolls, so the dry circle follows a thumb that is swiping as well as one that is still.
export class Pointer {
  constructor() {
    this.x = 0; this.y = 0; this.last = -1e9; this.down = false; this.inside = false; this.touch = false;
    this.moved = false;              // ever moved: until then the circle stays round the headline
    const set = (x, y, touch) => { this.x = x; this.y = y; this.last = performance.now(); this.inside = true; this.touch = touch; this.moved = true; };
    addEventListener('pointermove', (e) => set(e.clientX, e.clientY, e.pointerType === 'touch'), { passive: true });
    addEventListener('pointerdown', (e) => { set(e.clientX, e.clientY, e.pointerType === 'touch'); this.down = true; }, { passive: true });
    addEventListener('touchmove', (e) => { const t = e.touches[0]; if (t) set(t.clientX, t.clientY, true); }, { passive: true });
    addEventListener('pointerup', () => { this.down = false; }, { passive: true });
    addEventListener('pointercancel', () => { this.down = false; }, { passive: true });
    document.addEventListener('pointerleave', () => { this.inside = false; });
    document.documentElement.addEventListener('mouseleave', () => { this.inside = false; });
  }
  // it has moved within the last `idle` ms and is on the page
  active(idle = 3800) { return this.moved && this.inside && performance.now() - this.last < idle; }
}
