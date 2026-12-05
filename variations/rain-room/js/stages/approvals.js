// One slip at a time drifts into the dry circle, settles and unfolds into a request you can read and answer.
// Approve sends it away; the next one is already on its way.
export const REQUESTS = [
  { what: 'Refund', from: 'Billing', slug: 'nectar' },
  { what: 'Offer', from: 'Hiring', slug: 'lodge' },
  { what: 'Reorder', from: 'Orders', slug: 'pier' },
  { what: 'Quote', from: 'Sales', slug: 'orbit' },
  { what: 'Invoice', from: 'Books', slug: 'pantry' },
  { what: 'Shift swap', from: 'Team', slug: 'lanyard' },
];
const ease = (t) => 1 - Math.pow(1 - t, 3);
const clamp01 = (x) => Math.max(0, Math.min(1, x));

export class Approvals {
  constructor(el, dir) {
    this.el = el; this.dir = dir; this.n = 0;
    this.state = 'wait'; this.t = 0; this.wait = 2.4;
    this.pos = { x: dir.W / 2, y: dir.H * 0.7 };
    this.fromX = 0;
    this.slot = el.parentElement.querySelector('.rest-slot');
    this.title = el.querySelector('.rest-title'); this.swatch = el.querySelector('.rest-swatch');
    this.status = el.querySelector('.rest-status');
    el.querySelector('[data-approve]').addEventListener('click', () => this.decide('approve'));
    el.querySelector('[data-reject]').addEventListener('click', () => this.decide('reject'));
    this.tools = new Map(dir.tools.map((t) => [t.slug, t]));
  }
  start() { this.el.hidden = true; }

  next() {
    const r = REQUESTS[this.n++ % REQUESTS.length];
    this.title.firstChild.textContent = `${r.what} from ${r.from}.`;
    const tool = this.tools.get(r.slug);
    this.swatch.style.background = '#' + (tool ? tool.slip.getHexString() : 'ffc6c0');
    this.el.style.setProperty('--slip', '#' + (tool ? tool.slip.getHexString() : 'ffc6c0'));
    this.state = 'fall'; this.t = 0; this.fromX = (Math.random() < 0.5 ? -1 : 1) * (50 + Math.random() * 70);
    this.el.hidden = false; this.el.dataset.state = 'fall';
    this.dir.restNow = true;
  }

  decide(kind) {
    if (this.state !== 'open') return;
    this.state = kind === 'approve' ? 'away' : 'drop'; this.t = 0;
    this.el.dataset.state = this.state;
    this.status.textContent = kind === 'approve' ? 'Approved. The work carries on.' : 'Rejected.';
  }

  // where the card rests: the slot reserved for it at the foot of the clearing
  spot() {
    const r = this.slot.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  update(S, dt, active) {
    if (!active) { if (this.state !== 'wait') { this.el.hidden = true; this.state = 'wait'; this.wait = 1.5; } return; }
    this.t += dt;
    if (this.state === 'wait') { this.wait -= dt; if (this.wait <= 0) this.next(); return; }
    const sp = this.spot();
    let x = sp.x, y = sp.y, rot = -3, sc = 1, open = 0, op = 1;
    if (this.state === 'fall') {
      const a = clamp01(this.t / 2.6), e = ease(a);
      x = sp.x + this.fromX * Math.pow(1 - e, 1.5);
      y = sp.y - (sp.y + 80) * Math.pow(1 - a, 2.2);
      rot = (1 - e) * 24 * Math.sign(this.fromX) - 3 * e;
      sc = 0.2 + 0.2 * e; open = 0;
      if (a >= 1) { this.state = 'unfold'; this.t = 0; this.el.dataset.state = 'unfold'; }
    } else if (this.state === 'unfold') {
      const a = ease(clamp01(this.t / 0.7));
      sc = 0.4 + 0.6 * a; open = a; rot = -3;
      y += Math.sin(a * Math.PI) * -8;
      if (this.t > 0.7) { this.state = 'open'; this.t = 0; this.el.dataset.state = 'open'; }
    } else if (this.state === 'open') {
      open = 1; y += Math.sin(this.t * 1.6) * 3; rot = -3 + Math.sin(this.t * 1.1) * 0.8;
      if (this.t > 16) this.decide('reject');   // nobody answered: it carries on to the desks
    } else if (this.state === 'away') {
      const a = clamp01(this.t / 0.9), e = ease(a);
      x += e * 420; y -= e * (this.dir.H * 0.5); rot = -3 + e * 40; sc = 1 - 0.8 * e; open = 1 - e * 0.5; op = 1 - clamp01((a - 0.6) / 0.4);
      if (a >= 1) { this.finish(); return; }
    } else if (this.state === 'drop') {
      const a = clamp01(this.t / 0.9), e = ease(a);
      y += e * (this.dir.H * 0.6); rot = -3 - e * 14; sc = 1 - 0.7 * e; open = 1 - e * 0.5; op = 1 - clamp01((a - 0.55) / 0.45);
      if (a >= 1) { this.finish(); return; }
    }
    this.pos.x += (x - this.pos.x) * (this.state === 'fall' ? 1 : 1 - Math.exp(-dt * 9));
    this.pos.y += (y - this.pos.y) * (this.state === 'fall' ? 1 : 1 - Math.exp(-dt * 9));
    const s = this.el.style;
    s.transform = `translate(${this.pos.x.toFixed(1)}px, ${this.pos.y.toFixed(1)}px) translate(-50%, -50%) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
    s.setProperty('--open', open.toFixed(3));
    s.opacity = op.toFixed(3);
  }

  finish() { this.el.hidden = true; this.state = 'wait'; this.wait = 3.2; this.dir.restNow = false; }
}
