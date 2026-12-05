// Only a few reach your hands. The moment you arrive the rain thins to a few sheets and the three requests that need a
// person land as cards on your desk; each yes sends one away. Leave the stage and the cards are dealt again.
import { REQUESTS } from './approvals.js';

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Few {
  constructor(el, dir) {
    this.el = el; this.dir = dir;
    this.clearEl = el.querySelector('[data-clear]');
    this.list = el.querySelector('#hands');
    this.sub = el.querySelector('.sub');
    this.subText = this.sub.textContent;
    this.left = 3; this.resolved = false;
    const tools = new Map(dir.tools.map((t) => [t.slug, t]));
    this.cards = [REQUESTS[0], REQUESTS[2], REQUESTS[5]].map((r, i) => {
      const li = document.createElement('li');
      li.className = 'hand';
      const t = tools.get(r.slug);
      li.style.setProperty('--slip', '#' + t.slip.getHexString());
      li.innerHTML = `<span class="hand-swatch" aria-hidden="true"></span><p class="rest-title">${r.what} from ${r.from}.<br><span>Approve?</span></p><div class="rest-actions"><button class="btn btn-say btn-sm" type="button" data-approve>Approve</button><button class="btn btn-sm" type="button" data-reject>Reject</button></div>`;
      li.querySelector('[data-approve]').addEventListener('click', () => this.answer(li));
      li.querySelector('[data-reject]').addEventListener('click', () => this.answer(li));
      this.list.append(li);
      return li;
    });
  }

  answer(li) {
    if (li.classList.contains('gone')) return;
    li.classList.add('gone');
    if (--this.left === 0) { this.resolved = true; this.sub.textContent = 'Everything else was caught.'; this.sub.classList.add('is-new'); }
  }

  update(S) {
    // thin at once on arrival; the rain comes back as the stage scrolls away, ready for the roof
    const away = 1 - smooth(0.55, 1, this.el.getBoundingClientRect().bottom / this.dir.H);
    S.density = this.resolved ? 1 : 0.1 + 0.9 * away;   // a handful of the big near sheets stay
    S.pointerR = this.dir.pointerR * 0.6;
  }

  always(S, dt, active) {
    const b = this.el.getBoundingClientRect();
    // the cards are on the desk whenever the stage holds the middle of the screen, whichever stage leads
    if (active || (b.top < this.dir.H * 0.5 && b.bottom > this.dir.H * 0.5)) { for (const c of this.cards) c.classList.add('in'); return; }
    if (b.bottom > 0 && b.top < this.dir.H) return;
    // off screen: deal the three cards again for the next visit
    for (const c of this.cards) c.classList.remove('in', 'gone');
    if (this.left !== 3) { this.left = 3; this.resolved = false; this.sub.textContent = this.subText; this.sub.classList.remove('is-new'); }
  }
}
