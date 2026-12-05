// "Close all thirty-five of {Name}'s tabs.": scrolling shuts the tabs one after another; each drops as a card of its
// tool's colour, lands, and is a desk at work, carrying the company's plate. When the last tab is gone the browser
// closes, the desks settle up into its place and the company's name hangs over them. Everything is a function of one
// number (how far down the section you are), so it runs backwards as faithfully as forwards. (The effect is the
// quiet-room page's, unchanged; here the desks are the company's.)
import { TOOLS } from './tabs-tools.js';
import { deskMarkup, DEFS } from './tabs-desk.js';
import { onName } from './name.js';
import { barH } from './scroll.js';
import { latch } from './latch.js';

const STILL = new URLSearchParams(location.search).get('still') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const ease = { in: (u) => u * u, out: (u) => 1 - (1 - u) * (1 - u), back: (u) => { const c = 2.2; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); } };
const N = TOOLS.length;
const initial = (n) => (Array.from((n || 'Your company').trim())[0] || 'Y').toUpperCase();

export function setupTabs(){
  document.body.insertAdjacentHTML('afterbegin', DEFS);
  const section = document.getElementById('tabs'), stage = section.querySelector('.tb-stage');
  const strip = section.querySelector('.tb-strip'), field = section.querySelector('.tb-field'), fall = section.querySelector('.tb-fall');
  const browser = section.querySelector('.tb-browser');
  const plate = section.querySelector('.tb-plate');
  const tabs = [], desks = [], chips = [], monos = [];
  TOOLS.forEach((t, i) => {
    const tab = document.createElement('div');
    tab.className = 'tb-tab'; tab.style.setProperty('--c', t.pastel);
    tab.innerHTML = `<img src="/marks/${t.slug}.svg" alt="" width="13" height="13">`;
    strip.appendChild(tab); tabs.push(tab);
    const d = document.createElement('div');
    d.className = 'tb-desk'; d.innerHTML = deskMarkup(t, i); d.style.setProperty('--i', i);
    // the company's plate on the desk's front edge: its initial, as the owner column marks every line further on
    const mono = document.createElement('i');
    mono.className = 'tb-mono';
    d.appendChild(mono); monos.push(mono);
    field.appendChild(d); desks.push(d);
    const c = document.createElement('div');
    c.className = 'tb-chip'; c.style.setProperty('--c', t.pastel); c.innerHTML = `<u></u><img src="/marks/${t.slug}.svg" alt="" width="12" height="12"><b>&times;</b>`;
    fall.appendChild(c); chips.push(c);
  });
  onName((n) => { const k = initial(n); monos.forEach((m) => { m.textContent = k; }); });

  // where everything stands, in stage pixels: the tabs along the browser, the desks in a field that widens toward you
  let geo = null;
  function layout(){
    const W = stage.clientWidth, H = stage.clientHeight, phone = W < 640;
    const sb = strip.getBoundingClientRect(), st = stage.getBoundingClientRect();
    const cols = phone ? 5 : 7, rows = N / cols;
    const g = { W, H, tab: [], desk: [], stripL: sb.left - st.left, stripW: sb.width };
    const tw = sb.width / N;
    for (let i = 0; i < N; i++) g.tab.push({ x: sb.left - st.left + tw * (i + 0.5), y: sb.top - st.top + sb.height / 2 });
    const bw = Math.min(W, 1040), top = H * (phone ? 0.42 : 0.44), bot = H * 0.93;
    for (let i = 0; i < N; i++){
      const r = Math.floor(i / cols), c = i % cols, f = rows > 1 ? r / (rows - 1) : 1;
      const spacing = bw * (phone ? 0.17 + 0.05 * f : 0.092 + 0.058 * f), dw = spacing * (phone ? 1.08 : 0.96);
      const y = top + (bot - top) * Math.pow(f, 0.9);
      g.desk.push({ x: W / 2 + (c - (cols - 1) / 2) * spacing, y, w: dw });
    }
    g.lift = Math.min(browser.offsetHeight * 0.45, H * 0.14); g.closed = -1;
    geo = g;
    desks.forEach((d, i) => { const p = g.desk[i]; d.style.cssText += `;left:${(p.x - p.w / 2).toFixed(1)}px;top:${(p.y - p.w * 0.825).toFixed(1)}px;width:${p.w.toFixed(1)}px;--dw:${p.w.toFixed(1)}px;z-index:${Math.round(p.y)}`; });
    shown = -1;
  }

  const start = (i) => 0.05 + (i / N) * 0.62, dur = 0.27;
  let P = 0, target = 0, shown = -1, raf = 0, visible = false;
  function render(p){
    if (!geo) return;
    if (Math.abs(p - shown) < 0.0004) return;
    shown = p;
    let landedAll = true;
    // each tab's share of the strip, so a falling card leaves from where its tab stands while it shuts
    const grow = [];
    let G = 0;
    for (let i = 0; i < N; i++){ const g = 1 - ease.out(clamp(clamp((p - start(i)) / dur) / 0.14)); grow.push(g); G += g; }
    let before = 0;
    for (let i = 0; i < N; i++){
      const u = clamp((p - start(i)) / dur);
      const ox = geo.stripL + geo.stripW * (before + grow[i] / 2) / Math.max(G, 1e-6); before += grow[i];
      const tab = tabs[i], chip = chips[i], desk = desks[i];
      // the tab: pressed, then squeezed shut
      const shut = clamp(u / 0.14);
      tab.style.flexGrow = grow[i].toFixed(3);
      tab.hidden = shut >= 1;
      tab.classList.toggle('press', u > 0 && shut < 1);
      // the card falls to its desk
      const f = clamp((u - 0.1) / 0.9);
      if (f > 0 && f < 1){
        const a = { x: ox, y: geo.tab[i].y }, b = geo.desk[i];
        const e = ease.in(f), x = a.x + (b.x - a.x) * ease.out(f) * 0.9 + (b.x - a.x) * 0.1 * f;
        const y = a.y + (b.y - b.w * 0.42 - a.y) * e;
        const f0 = clamp(f - 0.06), x0 = a.x + (b.x - a.x) * ease.out(f0) * 0.9 + (b.x - a.x) * 0.1 * f0, y0 = a.y + (b.y - b.w * 0.42 - a.y) * ease.in(f0);
        const ang = Math.atan2(y - y0, x - x0), len = Math.min(Math.hypot(x - x0, y - y0) * 4, 90);
        chip.style.opacity = '1';
        chip.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(Math.sin(i * 3.1) * 22 + f * 140 * Math.sign(Math.sin(i * 1.7))).toFixed(1)}deg) scale(${(1 - 0.55 * ease.in(f)).toFixed(3)})`;
        chip.style.setProperty('--mix', f.toFixed(2));
        chip.style.setProperty('--ta', `${ang.toFixed(3)}rad`); chip.style.setProperty('--tl', `${len.toFixed(0)}px`);
      } else chip.style.opacity = '0';
      // the desk it lands on: drawn faintly, inked in at the landing, then it works
      const l = clamp((f - 0.82) / 0.18), lb = ease.back(l);
      desk.style.setProperty('--l', f >= 1 ? 1 : l.toFixed(3));
      desk.style.setProperty('--lb', f >= 1 ? 1 : Math.max(lb, 0).toFixed(3));
      if (f < 1) landedAll = false;
    }
    field.classList.toggle('working', landedAll);
    // the last tab gone, the window has nothing left to show: it closes, and the desks settle up into its place, under
    // the company's name
    const c = ease.out(clamp((p - 0.92) / 0.07));
    if (c !== geo.closed){
      geo.closed = c;
      browser.style.opacity = (1 - c).toFixed(3);
      browser.style.transform = c ? `translateY(${(-14 * c).toFixed(1)}px) scale(${(1 - 0.04 * c).toFixed(3)})` : '';
      browser.style.visibility = c > 0.995 ? 'hidden' : '';
      field.style.transform = c ? `translateY(${(-geo.lift * c).toFixed(1)}px) scale(${(1 + 0.05 * c).toFixed(3)})` : '';
    }
  }
  // the company's plate comes down in time once the window has closed, never resting half in (latch.js)
  const plateIn = latch(0.45);
  let plateK = -1, last = 0;
  function loop(now = performance.now()){
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    const r = section.getBoundingClientRect(), vh = innerHeight;
    const bar = barH();
    target = STILL ? 0.58 : clamp((bar - r.top) / Math.max(r.height - vh + bar, 1));
    // the picture follows the scroll a little late, so the closing has weight
    P += (target - P) * (STILL ? 1 : 0.14);
    if (Math.abs(target - P) < 0.0006) P = target;
    render(P);
    const k = plateIn(target > 0.95 ? 1 : 0, STILL ? 0 : dt);
    if (k !== plateK){ plateK = k; plate.style.setProperty('--k', (k * k * (3 - 2 * k)).toFixed(3)); }
    if (visible && !STILL) raf = requestAnimationFrame(loop);
    else last = 0;
  }
  new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; if (visible && !raf) raf = requestAnimationFrame(loop); }).observe(section);
  addEventListener('resize', () => { layout(); if (!raf) raf = requestAnimationFrame(loop); });
  document.fonts.ready.then(() => { layout(); loop(); });
  layout();
}
