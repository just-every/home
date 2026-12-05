// "This is what you pay. Every month. Forever." then "Shred it.": scroll position drives one sticky stage.
// 0 - 0.3   the receipt unrolls from the printer under the header, month after month, down past the foot of the screen
// 0.28 - 0.44 a shredder rises under it; the headline leaves, then "Shred it." arrives in its place
// 0.3 - 0.92 the receipt feeds through; its eight strips (one per rented line) land as eight columns of desks
import { makeShred } from './shred-draw.js';

const MONTHS = ['February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const smooth = (x) => x * x * (3 - 2 * x);
const STILL_P = 0.8;

export function setupReceipt(root){
  const stage = root.querySelector('.rent-stage');
  const track = root.querySelector('.rent-track');
  const machine = root.querySelector('.rent-machine');
  const copy = root.querySelector('.rent-copy');
  const receipt = root.querySelector('[data-receipt]');
  const canvas = root.querySelector('.rent-canvas');
  const still = document.documentElement.classList.contains('is-still');

  // the year after January, and on: the same lines every month (copies, hidden from screen readers)
  const first = receipt.querySelector('.r-month');
  for (const m of MONTHS){
    const c = first.cloneNode(true);
    c.setAttribute('aria-hidden', 'true');
    c.querySelector('h3').textContent = m;
    receipt.append(c);
  }
  const again = document.createElement('div');
  again.innerHTML = first.innerHTML;
  again.className = 'r-month';
  again.setAttribute('aria-hidden', 'true');
  again.querySelector('h3').textContent = 'January';
  receipt.append(again);
  const foot = document.createElement('p');
  foot.className = 'r-foot';
  foot.setAttribute('aria-hidden', 'true');
  foot.textContent = 'Renews. Every month.';
  receipt.append(foot);

  // the shredder's teeth
  const teeth = root.querySelector('.sh-teeth');
  for (let i = 0; i < 26; i++){
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    r.setAttribute('x', 56 + i * 16); r.setAttribute('y', 48); r.setAttribute('width', 9); r.setAttribute('height', 9); r.setAttribute('rx', 1.5);
    teeth.append(r);
  }

  const shred = makeShred(canvas);
  let geo = null, R = 0, raf = 0, lastP = -1;
  function measure(){
    const w = stage.clientWidth, h = stage.clientHeight;
    const cs = getComputedStyle(machine);
    const rw = parseFloat(cs.getPropertyValue('--rw'));
    const cx = w * parseFloat(cs.getPropertyValue('--cx')) / 100;
    R = receipt.offsetHeight;
    // the printer sits 16 px above its mouth (receipt.css); --top itself may be a calc() of the header's height
    const top = parseFloat(getComputedStyle(root.querySelector('.printer')).top) + 16;
    geo = { w, h, rw, cx, top, phone: w < 760 };
    shred.resize(w, h);
    lastP = -1;
  }
  function progress(){
    if (still) return STILL_P;
    const r = track.getBoundingClientRect();
    return clamp01(-r.top / Math.max(r.height - innerHeight, 1));
  }
  function draw(){
    raf = 0;
    const p = progress();
    if (Math.abs(p - lastP) < 1e-4) return;
    lastP = p;
    const { h } = geo;
    const slotFinal = h * (geo.phone ? 0.56 : 0.5);
    const e = smooth(clamp01((p - 0.28) / 0.16));
    const slot = slotFinal + (1 - e) * (h * 0.62 + 60);
    // the receipt's lower edge: down the screen, then on through the shredder until its top has gone in. The beat
    // opens with the end of the roll already out of the printer (under the header, or under the copy band on a phone),
    // so no scroll position shows the headline over bare paper
    const yb0 = h * 1.04, ys = geo.top + Math.min(0.36 * (h - geo.top), 320);
    const yb = p < 0.3 ? ys + (yb0 - ys) * smooth(p / 0.3) : yb0 + (p - 0.3) / 0.62 * (R + slotFinal + 24 - yb0);
    machine.style.setProperty('--slot', slot.toFixed(1) + 'px');
    machine.style.setProperty('--feed', (yb - R).toFixed(1) + 'px');
    // the headlines never share the screen: the first is gone before "Shred it." starts to arrive
    const k = clamp01((p - 0.28) / 0.14);
    copy.style.setProperty('--out', smooth(clamp01(k / 0.42)).toFixed(3));
    copy.style.setProperty('--in', smooth(clamp01((k - 0.52) / 0.48)).toFixed(3));
    const fed = Math.max(0, yb - slot);
    root.dataset.feeding = String(p > 0.32 && p < 0.92);
    shred.draw({ ...geo, slot, fed, p, shredderIn: e });
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
  measure();
  draw();
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', () => { measure(); kick(); });
  shred.ready.then(() => { lastP = -1; kick(); });
}
