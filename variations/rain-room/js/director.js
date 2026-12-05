// Conducts the page: which stage is in view, where the main dry circle goes (round the words you are reading, or
// under your finger once you move), how fast time runs and how thick the rain is.
import { Hero } from './stages/hero.js';
import { Stand } from './stages/stand.js';
import { Caught } from './stages/caught.js';
import { Few } from './stages/few.js';
import { Roof } from './stages/roof.js';
import { Close } from './stages/close.js';
import { Edges } from './edges.js';

// clip: keep only the part of the block below this line and above the screen's foot (a card coming up from below
// gets a dry field round what is on screen of it, not round the whole card)
export const homeOf = (el, W, H, clip) => {
  let b = el.getBoundingClientRect();
  if (clip != null) {
    const top = Math.max(b.top, clip), bottom = Math.max(top + 1, Math.min(b.bottom, H));
    b = { left: b.left, width: b.width, top, height: bottom - top };
  }
  const pad = parseFloat(el.dataset.clear || '1');
  // an ellipse that hugs the block: lines of text are widest in the middle, so it needs less than the corners ask for
  const phone = W < 760;
  let a = (b.width / 2 * (phone ? 1.0 : 1.2) + (phone ? 12 : 34)) * pad, h = (b.height / 2 * (phone ? 1.04 : 1.3) + (phone ? 14 : 34)) * pad;
  a = Math.min(a, phone ? W * 0.335 : W * 0.5);
  return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: a, k: Math.min(phone ? 1.7 : 2.2, h / a) };
};

export class Director {
  constructor(ctx) {
    Object.assign(this, ctx);
    this.simTime = 0;
    this.timeScale = 1;
    this.density = 1;
    this.S = {};
    this.placed = false;
  }

  init() {
    const { W, H } = this;
    this.pointerR = W < 760 ? 100 : Math.max(110, Math.min(190, W * 0.125));
    const make = (Cls, id) => { const el = document.getElementById(id); return el ? new Cls(el, this) : null; };
    this.stages = [make(Hero, 'hero'), make(Stand, 'stand'), make(Caught, 'caught'), make(Few, 'few'), make(Roof, 'roof'), make(Close, 'close')].filter(Boolean);
    this.edges = new Edges(this);   // after the stages, which build some of the copy it masks
  }

  // the stage in view is the one whose words are nearest the middle of the screen (stages may overlap as one hands
  // over to the next, so the section alone does not say)
  activeStage() {
    const mid = this.H * 0.5;
    let best = null, bd = 1e9, any = this.stages[0], ad = 1e9;
    for (const s of this.stages) {
      const b = s.el.getBoundingClientRect();
      if (b.bottom <= 0 || b.top >= this.H) continue;
      const c = s.clearEl.getBoundingClientRect();
      const d = mid < c.top ? c.top - mid : mid > c.bottom ? mid - c.bottom : 0;
      if (d < ad) { ad = d; any = s; }
      if (+(s.clearEl.style.getPropertyValue('--edge') || 1) < 0.35) continue;   // words already fading out under the header
      if (d < bd) { bd = d; best = s; }
    }
    return best || any;
  }

  advance(dt, _unused, warm) {
    const { W, H, circles, pointer } = this;
    const stage = this.activeStage();
    this.stage = stage;
    const S = this.S;
    S.home = homeOf(stage.clearEl, W, H);
    S.pointerR = this.pointerR;
    S.timeScale = 1; S.density = 1; S.noPointer = false; S.idle = 3800;
    stage.update(S, dt, warm);
    for (const s of this.stages) s.before?.(S, dt);

    // the main circle: round the words until the visitor moves, then wherever they are
    // (screen positions, moved into the canvas when it has ridden up onto the footer)
    const sh = this.edges.shift;
    const follow = !S.noPointer && pointer.active(S.idle);
    const home = { ...S.home, y: S.home.y + sh };
    const t = follow ? { x: pointer.x, y: pointer.y + sh, r: S.pointerR } : home;
    if (!this.placed || warm) { circles.place(0, home.x, home.y, home.r, home.k); this.placed = true; }
    circles.aim(0, t.x, t.y, S.mainR != null ? S.mainR : t.r, follow || S.mainR != null ? 1 : t.k);
    circles.update(dt);
    for (const s of this.stages) s.always?.(S, dt, stage === s);
    this.edges.update();

    const k = 1 - Math.exp(-dt * 6);
    this.timeScale += (S.timeScale - this.timeScale) * (warm ? 1 : k);
    this.density += (S.density - this.density) * (warm ? 1 : 1 - Math.exp(-dt * 8));
    this.simTime += dt * this.timeScale;
  }
}
