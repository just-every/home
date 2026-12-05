// "This is what {Name} pays. Every month. Forever." then "Shred it.": the section's scroll progress drives one sticky
// stage (adapted from the stop-paying-rent page).
// 0 - 0.3     the bill, addressed to the company, unrolls from the printer above the screen, month after month
// 0.28 - 0.44 a shredder rises under it; the headline leaves, then "Shred it." arrives in its place
// 0.3 - 0.95  the bill feeds through; its six strips (one per rented line) land as desks of the six tools it now owns
import { makeShred } from './shred-draw.js';
import { SHRED_TOOLS, MONTHS } from './shred-bill.js';
import { onName } from './name.js';
import { latch } from './latch.js';

const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const smooth = (x) => x * x * (3 - 2 * x);
const mk = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = text; return el; };

function month(name){
  const m = mk('div', 'r-month');
  m.append(mk('h3', '', name));
  const ul = mk('ul');
  for (const t of SHRED_TOOLS){ const li = mk('li'); li.append(mk('span', '', t.rented), mk('i')); ul.append(li); }
  const due = mk('p', 'r-due');
  due.append(mk('span', '', 'Due'), mk('i'));
  m.append(ul, due);
  return m;
}

export function setupShred(){
  const root = document.getElementById('rent');
  const stage = root.querySelector('.rent-stage');
  const machine = root.querySelector('.rent-machine');
  const copy = root.querySelector('.rent-copy');
  const receipt = root.querySelector('[data-receipt]');
  const canvas = root.querySelector('.rent-canvas');

  // January, then the rest of the year and on into the next: the same lines every month (the copies are hidden from
  // screen readers)
  receipt.append(month('January'));
  for (const m of [...MONTHS, 'January']){ const c = month(m); c.setAttribute('aria-hidden', 'true'); receipt.append(c); }
  // the end of the roll, which prints first: who pays it, and that it never stops
  const acct = mk('p', 'r-to r-acct');
  const acctName = mk('b');
  acct.append(mk('span', '', 'Billed to'), acctName);
  const foot = mk('p', 'r-foot', 'Renews. Every month.');
  acct.setAttribute('aria-hidden', 'true');
  foot.setAttribute('aria-hidden', 'true');
  receipt.append(acct, foot);

  // the shredder's teeth
  const teeth = root.querySelector('.sh-teeth');
  for (let i = 0; i < 26; i++){
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    r.setAttribute('x', 56 + i * 16); r.setAttribute('y', 48); r.setAttribute('width', 9); r.setAttribute('height', 9); r.setAttribute('rx', 1.5);
    teeth.append(r);
  }

  const shred = makeShred(canvas);
  let geo = null, R = 0, lastP = -1, feeding = null, lastK = -1;
  const swap = latch(0.75);
  function measure(){
    const w = stage.clientWidth, h = stage.clientHeight;
    const cs = getComputedStyle(machine);
    const rw = parseFloat(cs.getPropertyValue('--rw'));
    const cx = w * parseFloat(cs.getPropertyValue('--cx')) / 100;
    R = receipt.offsetHeight;
    geo = { w, h, rw, cx, top: parseFloat(cs.getPropertyValue('--top')) || 0, phone: w < 760 };
    shred.resize(w, h);
    lastP = -1;
  }
  function draw(p){
    if (Math.abs(p - lastP) < 1e-4) return;
    lastP = p;
    const { h } = geo;
    const slotFinal = h * (geo.phone ? 0.54 : 0.5);
    const e = smooth(clamp01((p - 0.28) / 0.16));
    const slot = slotFinal + (1 - e) * (h * 0.62 + 60);
    // the bill's lower edge: down the screen, then on through the shredder until its top has gone in (it starts at the
    // printer's mouth: the top of the screen, or under the copy band on a phone)
    const yb0 = h * 1.04;
    const yb = p < 0.3 ? geo.top + (yb0 - geo.top) * smooth(p / 0.3) : yb0 + (p - 0.3) / 0.65 * (R + slotFinal + 24 - yb0);
    machine.style.setProperty('--slot', slot.toFixed(1) + 'px');
    machine.style.setProperty('--feed', (yb - R).toFixed(1) + 'px');
    const fed = Math.max(0, yb - slot);
    const f = p > 0.32 && p < 0.95;
    if (f !== feeding){ feeding = f; root.dataset.feeding = String(f); }
    shred.draw({ ...geo, slot, fed, p, shredderIn: e });
  }

  measure();
  let p0 = 0;
  addEventListener('resize', () => { measure(); draw(p0); });
  // the bill's height changes with the name's wrap and once the font is in
  document.fonts?.ready.then(() => { measure(); draw(p0); });
  shred.ready.then(() => { lastP = -1; draw(p0); });
  onName((n) => { acctName.textContent = n || 'Your company'; if (geo){ measure(); draw(p0); } });
  return {
    el: root, still: 0.8,
    update(p, dt){
      p0 = p; if (!geo.h) measure(); draw(p);
      // the headlines swap in time once the shredder is coming up, never sharing the screen: the first is gone before
      // "Shred it." starts to arrive
      const k = swap(p > 0.34 ? 1 : 0, dt);
      if (k !== lastK){
        lastK = k;
        copy.style.setProperty('--out', smooth(clamp01(k / 0.42)).toFixed(3));
        copy.style.setProperty('--in', smooth(clamp01((k - 0.52) / 0.48)).toFixed(3));
      }
    },
  };
}
