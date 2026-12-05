// "{Name}'s support desk is already answering." A wall of customer messages runs away from the big card into the
// distance and keeps coming: the queue slides toward you as you scroll (and on its own, slowly, while you read). Every
// card that crosses the green answering line is answered and signed with the company's name. Touch a waiting card and
// it is answered at once. Every card on screen is a full, legible card: the wall is short enough that the farthest
// one still reads, and cards fade in out of the paper at the far end rather than shrinking to nothing.
import { onName } from './name.js';
import { TICKETS, CHANNEL, ICON, FACE } from './support-tickets.js';

const REPLY = 'Fixed, Olivia. Lower-case codes were being refused at checkout. Please try your code again.';
const STILL = new URLSearchParams(location.search).get('still') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;

// the wall in its own plane (px): card size and gaps, rows, the stretch of wall that is on screen (on a wide screen the
// near end slides under the paper beside the headline, css/support.css), where the answering line stands (in columns), how many columns one pass of the section moves the queue, and its own slow drift (px/s)
const WIDE = { cw: 290, ch: 190, gx: 26, gy: 22, rows: 3, xmin: -260, xmax: 1300, line: 2, travel: 4.5, drift: 9 };
const NARROW = { cw: 244, ch: 178, gx: 16, gy: 14, rows: 2, xmin: -40, xmax: 820, line: 1.5, travel: 3.5, drift: 7 };

const mk = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = text; return el; };
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const hhmm = (k) => { const m = ((18 * 60 + 4 + k * 7) % 1440 + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

function makeCard(){
  const k = mk('div', 'sp-t');
  const head = mk('p', 'sp-t-head');
  const face = mk('span', 'sp-t-face');
  const who = mk('span', 'sp-t-who');
  const name = mk('b');
  const ch = mk('span', 'sp-t-ch');
  const chIcon = mk('i');
  const chText = mk('span');
  ch.append(chIcon, chText);
  who.append(name, ch);
  head.append(face, who, mk('span', 'sp-t-state'));
  const q = mk('p', 'sp-t-q');
  const a = mk('div', 'sp-t-a');
  const wait = mk('p', 'sp-t-wait', 'New · waiting for a reply');
  const reply = mk('div', 'sp-t-reply');
  const by = mk('p', 'sp-t-by');
  const sign = mk('b');
  by.append(mk('i', 'sp-t-ok'), sign, mk('span', '', ' Support'));
  const text = mk('p', 'sp-t-text');
  reply.append(by, text);
  a.append(wait, reply);
  k.append(head, q, a);
  return { el: k, face, name, chIcon, chText, q, text, sign, k: null, on: false, x: null, o: -1, chan: '' };
}

function fill(c, k, r, rows){
  const n = ((k * rows + r) * 5) % TICKETS.length;
  const [who, chan, , ask, ans] = TICKETS[(n + TICKETS.length) % TICKETS.length];
  c.face.textContent = who[0];
  c.face.style.background = FACE[((k * 7 + r * 3) % FACE.length + FACE.length) % FACE.length];
  c.name.textContent = who;
  if (c.chan !== chan){ c.chan = chan; c.chIcon.innerHTML = ICON[chan]; }
  c.chText.textContent = `${CHANNEL[chan]} · ${hhmm(k * rows + r)}`;
  c.q.textContent = ask;
  c.text.textContent = ans;
}

export function setupSupport(){
  const el = document.getElementById('support');
  const wall = el.querySelector('.sp-wall');
  const typed = el.querySelector('.sp-typed');
  const card = el.querySelector('.sp-card');
  const G = matchMedia('(max-width: 760px)').matches ? NARROW : WIDE;
  const pitch = G.cw + G.gx;
  const lineX = G.line * pitch - G.gx / 2;
  wall.style.setProperty('--cw', `${G.cw}px`);
  wall.style.setProperty('--ch', `${G.ch}px`);
  wall.style.setProperty('--wall-h', `${G.rows * G.ch + (G.rows - 1) * G.gy}px`);
  wall.style.setProperty('--line-x', `${lineX}px`);
  wall.style.setProperty('--wall-w', `${G.xmax}px`);

  const N = Math.ceil((G.xmax - G.xmin) / pitch) + 2;
  const slots = [];
  for (let j = 0; j < N; j++){
    for (let r = 0; r < G.rows; r++){
      const c = makeCard();
      c.j = j; c.r = r; c.y = r * (G.ch + G.gy);
      c.el.addEventListener('pointerenter', () => answer(c));
      c.el.addEventListener('pointerdown', () => answer(c));
      wall.append(c.el);
      slots.push(c);
    }
  }
  // the cards a visitor touched before the line reached them stay answered
  const touched = new Set();
  function answer(c){
    if (c.on || c.k === null) return;
    touched.add(`${c.k}:${c.r}`);
    c.on = true;
    c.el.classList.add('on', 'flash');
  }
  slots.forEach((c) => c.el.addEventListener('animationend', (e) => { if (e.animationName === 'sp-flash') c.el.classList.remove('flash'); }));
  onName((n) => { const t = n || 'Your company'; slots.forEach((c) => { c.sign.textContent = t; }); });

  let drift = 0, shown = -1, lastP = 0;
  return {
    // the still (reduced motion, ?still=1) stops the queue on a whole column, so no card stands half under the paper
    el, still: Math.round(0.62 * G.travel) / G.travel,
    update(p, dt = 0){
      if (!STILL) drift += dt * G.drift;
      const offset = p * G.travel * pitch + drift;
      const forward = p >= lastP;
      lastP = p;
      const kmin = Math.floor((offset + G.xmin - G.cw) / pitch);
      for (const c of slots){
        const k = kmin + (((c.j - kmin) % N) + N) % N;
        if (k !== c.k){
          c.k = k;
          fill(c, k, c.r, G.rows);
          c.on = null;   // re-decided below without a flash: this card has just come round
        }
        const x = k * pitch - offset;
        // fade in out of the paper at the far end, out again as it passes the near end
        const o = clamp01((x - G.xmin) / (0.4 * pitch)) * clamp01((G.xmax - x - G.cw) / (0.9 * pitch));
        const tx = Math.round(x * 10) / 10;
        if (tx !== c.x){ c.x = tx; c.el.style.transform = `translate3d(${tx}px, ${c.y}px, 0)`; }
        const oo = Math.round(o * 100) / 100;
        if (oo !== c.o){ c.o = oo; c.el.style.opacity = String(oo); c.el.style.visibility = oo > 0 ? 'visible' : 'hidden'; }
        const on = x + G.cw / 2 < lineX || touched.has(`${k}:${c.r}`);
        if (on !== c.on){
          const fresh = c.on === false && on && forward && oo > 0.2;
          c.on = on;
          c.el.classList.toggle('on', on);
          if (fresh) c.el.classList.add('flash');
          else c.el.classList.remove('flash');
        }
      }
      // the big card answers first, letter by letter: already under way as the stage arrives, so a visitor who lands
      // here never sees an empty reply
      const n = Math.round(REPLY.length * clamp01((p + 0.08) / 0.36));
      if (n !== shown){
        shown = n;
        typed.textContent = REPLY.slice(0, n);
        card.classList.toggle('answered', n >= REPLY.length);
        card.classList.toggle('writing', n > 0 && n < REPLY.length);
      }
    },
  };
}
