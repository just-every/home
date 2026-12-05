// "Everything you closed still runs." then "What's left: one thing that needs you."
// A floor of desks at work: the jobs off your list drop in from above, land in each desk's tray, are worked,
// ticked and filed, and a line rises over the desk saying which job just came off. Further down the one job
// that needs a person lifts off the Billing desk and comes to you as a sheet with Approve and Reject.
// The work runs on its own clock while the section is on screen; where the story stands is the scroll.
import { deskMarkup } from './desk-art.js';
import { tool, deskFor, USUAL, FLOOR } from './jobs.js';
import { wash } from './crowd-data.js';

const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const smooth = (x) => x * x * (3 - 2 * x);
const out = (x) => 1 - (1 - x) * (1 - x);
const back = (x) => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
// rows: count, desk bottom (fraction of the floor's height), desk width (fraction of its width), x span
const ROWS = {
  wide: [{ n: 6, y: 0.37, w: 0.108, x0: 0.15, x1: 0.85 }, { n: 5, y: 0.65, w: 0.15, x0: 0.1, x1: 0.9 }, { n: 4, y: 1.0, w: 0.205, x0: 0.08, x1: 0.92 }],
  phone: [{ n: 4, y: 0.27, w: 0.2, x0: 0.14, x1: 0.86 }, { n: 3, y: 0.5, w: 0.26, x0: 0.18, x1: 0.82 }, { n: 3, y: 0.74, w: 0.3, x0: 0.17, x1: 0.83 }, { n: 2, y: 1, w: 0.4, x0: 0.25, x1: 0.75 }],
};
// seconds from a job dropping in to the next one, and when its done-line goes. On a phone a row's desks are too close
// for two lines at once, so each desk in a row takes its own quarter of a longer cycle and its line is shorter
const CYCLE = { wide: 8.4, phone: 10.4 }, TAG_OUT = { wide: 6.1, phone: 5.3 };
const BILL = 'nectar';          // the desk the waiting sheet comes from
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export function setupRuns({ still, items }){
  const $ = (id) => document.getElementById(id);
  const section = $('runs'), pin = $('runs-pin'), floor = $('floor');
  const beatA = $('beat-a'), beatB = $('beat-b');
  const ask = $('ask'), doneLine = $('ask-done');
  let desks = [], grid = null, phone = null, W = 0, H = 0, origin = null, raf = 0, visible = false;
  let decided = null, goneAt = 0, clock = still ? 3.9 : 4.2, last = 0;
  let cycle = CYCLE.wide, tagOut = TAG_OUT.wide;

  function seat(){
    phone = innerWidth < 760;
    const rows = phone ? ROWS.phone : ROWS.wide, n = rows.reduce((a, r) => a + r.n, 0);
    // your lines first: each goes to the desk its words name, and a desk not yet on the floor takes a seat
    const mine = new Map();
    for (const text of items()){ const t = deskFor(text); if (t){ if (!mine.has(t.slug)) mine.set(t.slug, []); mine.get(t.slug).push(text); } }
    const slugs = FLOOR.slice(0, n);
    for (const s of mine.keys()){
      if (slugs.includes(s)) continue;
      for (let k = slugs.length - 1; k >= 0; k--) if (slugs[k] !== BILL && !mine.has(slugs[k])){ slugs[k] = s; break; }
    }
    // Billing sits in the middle of the middle row, so its sheet comes from the middle of the room
    const mid = rows[0].n + Math.floor(rows[1].n / 2);
    const bi = slugs.indexOf(BILL); [slugs[bi], slugs[mid]] = [slugs[mid], slugs[bi]];
    floor.textContent = '';
    grid = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    grid.setAttribute('class', 'grid'); grid.setAttribute('aria-hidden', 'true');
    floor.appendChild(grid);
    const gcd = (a, b) => (b ? gcd(b, a % b) : a);
    let step = Math.round(slugs.length * 0.45); while (gcd(step, slugs.length) !== 1) step++;
    cycle = CYCLE[phone ? 'phone' : 'wide']; tagOut = TAG_OUT[phone ? 'phone' : 'wide'];
    const slot = []; rows.forEach((r, ri) => { for (let k = 0; k < r.n; k++) slot.push((k + ri) % 4); });
    desks = slugs.map((slug, i) => {
      const t = tool(slug);
      const jobs = (mine.get(slug) || []).concat(USUAL[slug]);
      const d = document.createElement('div');
      d.className = 'rdesk'; d.innerHTML = deskMarkup(t, i + 7, { tray: true });
      const card = document.createElement('div');
      card.className = 'job'; card.style.setProperty('--c', wash(t.pastel, 0.7));
      card.innerHTML = '<b></b><i></i><i></i><u class="tick"></u>';
      const tag = document.createElement('p');
      tag.className = 'jobdone';
      tag.innerHTML = `<span class="ck" aria-hidden="true"></span><span class="tx"></span>`;
      floor.append(d, card, tag);
      // neighbours finish half a cycle apart, so two lines never rise side by side
      const k = (i * step) % slugs.length;
      return { t, el: d, card, tag, jobs, off: phone ? (slot[i] * cycle) / 4 : (k / slugs.length) * cycle, cyc: -1, row: 0, x: 0, y: 0, w: 0, h: 0 };
    });
    layout();
  }

  function layout(){
    W = floor.clientWidth; H = floor.clientHeight;
    const rows = phone ? ROWS.phone : ROWS.wide;
    let i = 0;
    rows.forEach((r, ri) => {
      for (let k = 0; k < r.n; k++, i++){
        const d = desks[i];
        d.row = ri;
        d.w = Math.min(W * r.w, H * r.w * (phone ? 1.25 : 1.75));
        d.h = d.w * 0.825;
        d.x = W * (r.x0 + (r.x1 - r.x0) * (r.n > 1 ? k / (r.n - 1) : 0.5));
        d.y = H * r.y;
        d.el.style.cssText = `left:${(d.x - d.w / 2).toFixed(1)}px;top:${(d.y - d.h).toFixed(1)}px;width:${d.w.toFixed(1)}px;z-index:${10 + ri * 10}`;
        d.card.style.zIndex = 11 + ri * 10;
        d.tag.style.zIndex = 60 + ri;
        d.k = (d.w * 0.6) / 124;           // the card's size in flight, in its own 124px
        d.tray = { x: d.x - d.w / 2 + d.w * (30 / 160), y: d.y - d.h + d.h * (64 / 132) };
        d.stack = { x: d.x - d.w / 2 + d.w * (68 / 160), y: d.y - d.h + d.h * (64 / 132) };
        d.from = { x: d.x + (k % 2 ? 1 : -1) * d.w * (0.45 + 0.3 * ((i * 0.37) % 1)), y: d.tray.y - d.h * 1.1 - (ri ? 30 : 10) };
        d.tagAt = { x: d.x, y: d.y - d.h + d.h * (28 / 132) };
      }
    });
    // the floor they stand on: boards running to one point above the room, and cross joints closing up with distance
    const vx = W / 2, vy = -H * 0.95;
    let g = '';
    for (let k = -9; k <= 9; k++){ const x = W / 2 + k * W * 0.085; g += `M${vx.toFixed(1)} ${vy.toFixed(1)} L${(vx + (x - vx) * 1.12).toFixed(1)} ${(H * 1.06).toFixed(1)} `; }
    for (const f of [0.12, 0.24, 0.38, 0.54, 0.72, 0.92]) g += `M${(-W * 0.2).toFixed(1)} ${(H * f).toFixed(1)} H${(W * 1.2).toFixed(1)} `;
    grid.setAttribute('viewBox', `0 0 ${W.toFixed(0)} ${H.toFixed(0)}`);
    grid.innerHTML = `<path d="${g}" fill="none" stroke="#243c60" stroke-width="1" stroke-opacity=".1"/>`;
    const b = desks.find((d) => d.t.slug === BILL);
    const fr = floor.getBoundingClientRect(), pr = pin.getBoundingClientRect();
    origin = { x: b.tray.x + fr.left - pr.left, y: b.tray.y + fr.top - pr.top };
    for (const d of desks) d.cyc = -1;
  }

  // one desk at clock T: where its card is, whether it is ticked, and its line
  function work(d, T, dim){
    const u = (T + d.off) % cycle, cyc = Math.floor((T + d.off) / cycle);
    if (cyc !== d.cyc){
      d.cyc = cyc;
      const text = d.jobs[cyc % d.jobs.length];
      d.card.querySelector('b').textContent = text;
      d.tag.querySelector('.tx').textContent = text;
      d.tag.classList.toggle('mine', items().includes(text));   // a line off your own list
      // keep the whole line on screen: an edge desk's tag slides in until it fits
      const m = floor.offsetLeft - 8, half = d.tag.offsetWidth / 2;
      d.tx = Math.min(Math.max(d.tagAt.x, half - m), W + m - half);
    }
    const c = d.card;
    let x, y, s, rot, o = 1;
    if (u < 1.15){
      // dropping in from above: across first, then down into the tray, shrinking to fit it
      const f = u / 1.15, a = d.from, b = d.tray;
      x = a.x + (b.x - a.x) * out(f); y = a.y + (b.y - a.y) * (f * f * (1.6 - 0.6 * f));
      s = d.k * (1 - 0.66 * smooth(f)); rot = (d.from.x < d.x ? -16 : 16) * (1 - f) - 5 * f; o = smooth(clamp(f / 0.3));
    } else if (u < 3.9){
      x = d.tray.x; y = d.tray.y - (u < 1.4 ? 3 * Math.sin(Math.PI * (u - 1.15) / 0.25) : 0); s = d.k * 0.34; rot = -5;
    } else if (u < 4.5){
      // filed: onto the done pile, and gone
      const f = smooth((u - 3.9) / 0.6);
      x = d.tray.x + (d.stack.x - d.tray.x) * f; y = d.tray.y + (d.stack.y - d.tray.y) * f - 6 * Math.sin(Math.PI * f); s = d.k * 0.34 * (1 - 0.15 * f); rot = -5 + 7 * f; o = 1 - f;
    } else o = 0;
    if (o > 0){
      c.style.opacity = o.toFixed(2);
      c.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) rotate(${rot.toFixed(1)}deg) scale(${s.toFixed(3)})`;
      c.style.setProperty('--wr', clamp((u - 1.3) / 2.2).toFixed(2));
      c.classList.toggle('ticked', u > 3.45);
    } else if (c.style.opacity !== '0') c.style.opacity = '0';
    d.el.classList.toggle('busy', u > 1.15 && u < 3.9);
    // the line over the desk: in as the job is ticked, held, then away
    const tIn = clamp((u - 3.5) / 0.3), tOut = clamp((u - tagOut) / 0.4), to = tIn * (1 - tOut) * (1 - dim);
    if (to > 0.01){
      d.tag.style.opacity = to.toFixed(2);
      d.tag.style.transform = `translate(${d.tx.toFixed(1)}px,${(d.tagAt.y - 8 * back(tIn) - 6 * tOut).toFixed(1)}px) translate(-50%,-100%) scale(${(0.9 + 0.1 * back(tIn)).toFixed(3)})`;
    } else if (d.tag.style.opacity !== '0') d.tag.style.opacity = '0';
  }

  function frame(now){
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    if (!still) clock += dt;
    const r = section.getBoundingClientRect(), vh = innerHeight;
    const t = clamp(-r.top / Math.max(r.height - vh, 1));
    // the beats: the scroll picks which heading is up and the swap runs in time, so a heading is whole or gone
    beatA.classList.toggle('on', t < 0.4); beatB.classList.toggle('on', t >= 0.4);
    // the one sheet: lifts off the Billing desk and comes forward; the floor steps back behind it
    const a = smooth(clamp((t - 0.4) / 0.18));
    if (t < 0.34 && decided){ decided = null; ask.classList.remove('approved', 'rejected', 'gone'); doneLine.textContent = ''; }
    const g = decided ? smooth(clamp((now - goneAt - 950) / 650)) : 0;
    const k = a * (1 - g);
    floor.style.opacity = (1 - 0.5 * k).toFixed(3);
    floor.style.transform = k ? `scale(${(1 - 0.035 * k).toFixed(4)})` : '';
    for (const d of desks) work(d, clock, k);
    if (origin){
      const pr = pin.getBoundingClientRect();
      const to = { x: pr.width / 2, y: pr.height * (phone ? 0.63 : 0.64) };
      const p = decided ? g : 1 - a;   // 0 at the front, 1 back at Billing
      const x = to.x + (origin.x - to.x) * p, y = to.y + (origin.y - to.y) * p - Math.sin(Math.PI * (1 - p)) * (decided ? 30 : 60) * (1 - (decided ? 0 : a));
      const s = 0.08 + 0.92 * (1 - p), rot = -2 + 10 * p;
      const vis = decided ? 1 - g : a;
      ask.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) rotate(${rot.toFixed(2)}deg) scale(${s.toFixed(4)})`;
      ask.style.opacity = clamp(vis * 3).toFixed(3);
      ask.style.visibility = vis < 0.005 ? 'hidden' : 'visible';
      ask.inert = !(a > 0.95 && !decided);
      doneLine.classList.toggle('on', decided && g > 0.6 && a > 0.5);
    }
    if (visible && (!still || decided)) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

  ask.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ask]');
    if (!b || decided) return;
    decided = b.dataset.ask;
    goneAt = performance.now();
    ask.classList.add(decided === 'approve' ? 'approved' : 'rejected');
    doneLine.textContent = decided === 'approve' ? 'Refunded. Nothing else needs you.' : 'Sent back to Billing. Nothing else needs you.';
    kick();
  });

  new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; last = 0; if (visible) kick(); }).observe(section);
  if (still) addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', () => { if ((innerWidth < 760) !== phone) seat(); else layout(); kick(); });
  document.fonts.ready.then(() => { layout(); kick(); });
  seat();
  return { reseat: () => { seat(); kick(); } };
}
