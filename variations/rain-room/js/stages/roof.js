// The roof is yours. One dry circle over a row of software. Rented, it leaks: rain pours through gaps in it, onto the
// words and the tiles. Yours, the gaps close and the rain goes round.
import { homeOf } from '../director.js';

const OWNED = ['happytohelp', 'orbit', 'pantry'];
const NS = 'http://www.w3.org/2000/svg';
const gapOf = (W) => (W < 760 ? 30 : 62);   // half width of a leak, in pixels

export class Roof {
  constructor(el, dir) {
    this.el = el; this.dir = dir;
    this.clearEl = el.querySelector('[data-clear]');
    this.ring = el.querySelector('#roof-ring');
    this.owned = false; this.manual = false; this.seal = 0;
    this.path = document.createElementNS(NS, 'path'); this.path.setAttribute('class', 'roof-line');
    this.ribs = document.createElementNS(NS, 'path'); this.ribs.setAttribute('class', 'roof-rib');
    this.ring.append(this.ribs, this.path);
    const tools = new Map(dir.tools.map((t) => [t.slug, t]));
    const list = el.querySelector('#tiles');
    this.tiles = OWNED.map((slug) => {
      const t = tools.get(slug), li = document.createElement('li');
      li.className = 'tile';
      li.innerHTML = `<span class="tile-rent"><i class="lock" aria-hidden="true"></i>${t.rented}</span><span class="tile-own"><span class="tile-mark" style="background:#${t.pastel.getHexString()}"><img src="/marks/${t.slug}.svg" alt="" width="26" height="26"></span>${t.name}</span>`;
      list.append(li);
      return li;
    });
    this.btns = [...el.querySelectorAll('[data-roof]')];
    this.btns.forEach((b) => b.addEventListener('click', () => { this.manual = true; this.set(b.dataset.roof === 'owned'); }));
    this.set(false);
  }

  set(owned) {
    this.owned = owned;
    this.el.classList.toggle('is-owned', owned);
    this.btns.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.roof === 'owned') === owned)));
  }

  progress() {
    const b = this.el.getBoundingClientRect();
    return Math.max(0, Math.min(1, -b.top / Math.max(1, b.height - this.dir.H)));
  }

  update(S, dt) {
    if (!this.manual) this.set(this.progress() > 0.5);
    S.noPointer = true; S.mainR = 0;
    this.live = true;
  }

  // the roof circle lives in slot 5 whenever this stage is the one in view
  always(S, dt, active) {
    const c = this.dir.circles;
    const sealTo = this.owned ? 1 : 0;
    this.seal += (sealTo - this.seal) * (1 - Math.exp(-dt * 2.6));
    const { W, H } = this.dir;
    const h = homeOf(this.clearEl, W, H);
    // the roof is wider than the words, so the leaks fall clear of them, and tall enough for its arch to clear the headline
    const A = W < 760 ? Math.max(h.r * 1.3, W * 0.6) : Math.min(h.r * 1.3, W * 0.47), k = (h.r * h.k + 56) / A, r = active ? A : 0;
    // arriving, the roof is there at once at its full size (no growing in after a jump); leaving, it is gone at once,
    // so the rain closes back in rather than leaving an empty clearing behind the words
    if (!active) c.place(5, h.x, h.y, 0, k);
    else if (c.c[5].r < 1) c.place(5, h.x, h.y, r, k);
    c.aim(5, h.x, h.y, r, k);
    const slot = c.c[5];
    slot.leak = 1 - this.seal;
    // two gaps in the roof, out beyond the edges of the tiles so the rain never crosses the words; they shut as it becomes yours
    const off = W < 760 ? Math.min(A * 0.74, W / 2 - 26) : A * 0.74;
    const gaps = [h.x - off, h.x + off, -9999], GAP = gapOf(W);
    const u = this.dir.sim.uniforms.uLeak.value;
    u.set(gaps[0], gaps[1], gaps[2], GAP);
    // the canopy is drawn only while this is the stage in view: it never trails off after the words have gone
    this.ring.style.opacity = this.clearEl.style.getPropertyValue('--edge') || 1;   // and it leaves with them
    this.drawRing(active ? slot : { r: 0 }, gaps, this.seal, GAP);
  }

  // the roof is drawn as a vaulted canopy: an outer and an inner arch with ribs between them and an eave at each foot,
  // and the gaps cut clean through all of it; the gaps close as the roof is sealed
  drawRing(c, gaps, seal, GAP) {
    if (c.r < 2) { this.path.setAttribute('d', ''); this.ribs.setAttribute('d', ''); return; }
    const hole = [];
    for (const g of gaps) {
      if (Math.abs(g - c.x) > c.r) continue;
      const k = Math.max(-1, Math.min(1, (g - c.x) / c.r)), th = Math.acos(k), w = (GAP / c.r) * (1 - seal * 1.05);
      if (w <= 0.001) continue;
      hole.push([-th - w, -th + w], [th - w, th + w]);
    }
    hole.sort((a, b) => a[0] - b[0]);
    // the stretches of roof that stand, from the left foot (-pi) over the top to the right foot (0)
    const spans = [];
    let cur = -Math.PI;
    for (const [a0, a1] of hole) { if (a0 >= 0) break; if (a0 > cur) spans.push([cur, a0]); cur = Math.max(cur, a1); }
    if (cur < 0) spans.push([cur, 0]);
    const T = Math.min(10, c.r * 0.06), rx = c.r, ry = c.r * c.k;
    const pt = (a, inset) => [c.x + (rx - inset) * Math.cos(a), c.y + (ry - inset) * Math.sin(a)];
    const f = (p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1);
    let d = '', ribs = '';
    const arc = (a0, a1, inset) => {
      if (a1 - a0 < 0.001) return;
      d += `M${f(pt(a0, inset))}A${(rx - inset).toFixed(1)} ${(ry - inset).toFixed(1)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${f(pt(a1, inset))}`;
    };
    for (const [a0, a1] of spans) {
      arc(a0, a1, 0); arc(a0, a1, T);
      // the cut ends of a gap are closed off, so the roof reads as a broken slab rather than two loose lines
      if (a0 > -Math.PI + 0.001) d += `M${f(pt(a0, 0))}L${f(pt(a0, T))}`;
      if (a1 < -0.001) d += `M${f(pt(a1, 0))}L${f(pt(a1, T))}`;
      const step = Math.PI / 22;
      for (let a = Math.ceil(a0 / step) * step; a < a1 - 0.02; a += step) if (a > a0 + 0.02) ribs += `M${f(pt(a, 0))}L${f(pt(a, T))}`;
    }
    // the eaves: where the roof meets the ground line it turns out a little, like a gutter
    const eave = Math.min(18, c.r * 0.08);
    if (spans.length && spans[0][0] <= -Math.PI + 0.001) d += `M${f(pt(-Math.PI, T))}L${f(pt(-Math.PI, 0))}l${(-eave).toFixed(1)} 3`;
    if (spans.length && spans[spans.length - 1][1] >= -0.001) d += `M${f(pt(0, T))}L${f(pt(0, 0))}l${eave.toFixed(1)} 3`;
    this.path.setAttribute('d', d);
    this.ribs.setAttribute('d', ribs);
  }
}
