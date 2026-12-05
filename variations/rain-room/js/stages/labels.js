// Names for the slips nearest you while time is slowed. The simulation's state is read back a few times a second;
// each chosen slip gets a card (its tool's mark, what it is, who caught it), a hairline to the card and a dashed
// line down to the tray that will catch it.
const KEEP = 5, GAP = 300;
const NS = 'http://www.w3.org/2000/svg';

export class Labels {
  constructor(root, dir) {
    this.dir = dir; this.root = root;
    this.box = root.querySelector('#labels'); this.svg = root.querySelector('#leaders');
    this.buf = new Float32Array(dir.sim.n * dir.sim.n * 4);
    this.sel = []; this.readAt = -1e9; this.on = false;
  }

  // the foot of the headline and its hint: cards stay below it
  clearBottom() { return this.root.querySelector('[data-clear]').getBoundingClientRect().bottom; }

  valid(i, a) {
    const s = this.dir.seeds[i], x = a[i * 4], y = a[i * 4 + 1];
    return y > this.top + 70 && y < this.dir.layout.sky - 90 && x > 30 && x < this.dir.W - 30 && s.rank < this.dir.density;
  }

  pick(a, S) {
    const { W, H, pointer, seeds, layout } = this.dir;
    const ax = pointer.active(7000) ? pointer.x : W / 2, ay = pointer.active(7000) ? pointer.y : H * 0.58;
    const home = S.home;
    const taken = this.sel.map((s) => [a[s.i * 4], a[s.i * 4 + 1]]);
    const usedTools = new Set(this.sel.map((s) => seeds[s.i].d.tool));
    while (this.sel.length < KEEP) {
      let best = -1, bd = 1e12;
      for (let i = 0; i < seeds.length; i++) {
        const s = seeds[i];
        if (!s.own || s.d.s < layout.sNear * 0.5 || !this.valid(i, a) || usedTools.has(s.d.tool)) continue;
        const x = a[i * 4], y = a[i * 4 + 1];
        if (Math.hypot((x - home.x) / home.r, (y - home.y) / (home.r * home.k)) < 0.9) continue;
        let ok = true;
        for (const [tx, ty] of taken) if (Math.hypot(x - tx, y - ty) < GAP) { ok = false; break; }
        if (!ok) continue;
        const d = (x - ax) ** 2 + (y - ay) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
      if (best < 0) break;
      this.sel.push(this.make(best));
      usedTools.add(seeds[best].d.tool);
      taken.push([a[best * 4], a[best * 4 + 1]]);
    }
  }

  make(i) {
    const s = this.dir.seeds[i], tool = this.dir.tools[s.d.tool];
    const el = document.createElement('div');
    el.className = 'tag';
    el.innerHTML = `<span class="tag-tile" style="background:#${tool.pastel.getHexString()}"><img src="/marks/${tool.slug}.svg" alt="" width="24" height="24"></span><span class="tag-words"><b>${tool.what}</b><span>Caught by <em>${tool.name}</em></span></span>`;
    this.box.append(el);
    const dot = document.createElementNS(NS, 'circle'); dot.setAttribute('class', 'lead-dot'); dot.setAttribute('r', '3.5');
    const line = document.createElementNS(NS, 'line'); line.setAttribute('class', 'lead');
    const tray = document.createElementNS(NS, 'line'); tray.setAttribute('class', 'lead tray');
    this.svg.append(tray, line, dot);
    requestAnimationFrame(() => el.classList.add('on'));
    return { i, el, line, tray, dot, w: 0, x: 0, y: 0 };
  }

  drop(s) {
    s.el.classList.remove('on');
    s.line.remove(); s.tray.remove(); s.dot.remove();
    setTimeout(() => s.el.remove(), 300);
  }

  update(slow, S, dt) {
    const { sim, desks, W, slips } = this.dir;
    const now = performance.now();
    this.top = this.clearBottom();
    if (!slow) {
      if (this.sel.length) { this.sel.forEach((s) => this.drop(s)); this.sel = []; desks.hot([]); }
      this.on = false;
      slips.emphasise([], dt);
      return;
    }
    this.on = true;
    if (now - this.readAt > 140) {
      this.readAt = now;
      const a = sim.read(this.buf);
      const keep = [];
      for (const s of this.sel) { if (this.valid(s.i, a)) keep.push(s); else this.drop(s); }
      this.sel = keep;
      this.pick(a, S);
      desks.hot(this.sel.map((s) => this.dir.seeds[s.i].desk));
      for (const s of this.sel) { s.x = a[s.i * 4]; s.y = a[s.i * 4 + 1]; s.vx = a[s.i * 4 + 2]; s.vy = a[s.i * 4 + 3]; s.at = now; }
    }
    slips.emphasise(this.sel.map((s) => s.i), dt);
    for (const s of this.sel) {
      const e = (now - s.at) / 1000 * this.dir.timeScale;
      const x = s.x + s.vx * e, y = s.y + s.vy * e;
      if (!s.w) s.w = s.el.offsetWidth || 190;
      const left = x < W * 0.5; s.left = left; s.px = x; s.py = y;
      s.cx = left ? x + 40 : x - 40 - s.w; s.cy = Math.max(this.top + 14, Math.min(this.dir.layout.sky - 110, y - 90));
    }
    // no two cards on top of each other: the later one steps up
    const placed = [];
    for (const s of this.sel.slice().sort((a, b) => a.px - b.px)) {
      for (const o of placed) if (Math.abs(o.cx - s.cx) < Math.max(o.w, s.w) + 14 && Math.abs(o.cy - s.cy) < 72) s.cy = o.cy + 74;
      placed.push(s);
    }
    for (const s of this.sel) {
      const x = s.px, y = s.py, cy = s.cy, cx = Math.max(8, Math.min(this.dir.W - 8 - s.w, s.cx));
      s.el.style.transform = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px)`;
      const ex = s.left ? cx + 8 : cx + s.w - 8;
      s.line.setAttribute('x1', x.toFixed(1)); s.line.setAttribute('y1', y.toFixed(1)); s.line.setAttribute('x2', ex.toFixed(1)); s.line.setAttribute('y2', (cy + 34).toFixed(1));
      s.dot.setAttribute('cx', x.toFixed(1)); s.dot.setAttribute('cy', y.toFixed(1));
      const d = this.dir.seeds[s.i].d;
      s.tray.setAttribute('x1', x.toFixed(1)); s.tray.setAttribute('y1', y.toFixed(1)); s.tray.setAttribute('x2', d.cx.toFixed(1)); s.tray.setAttribute('y2', d.trayY.toFixed(1));
    }
  }
}
