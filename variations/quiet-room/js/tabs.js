// "Close all thirty-five tabs.": scrolling shuts the tabs one after another; each drops as a card of its tool's colour,
// lands, and is a desk at work. Everything is a function of one number (how far down the section you are), so it
// runs backwards as faithfully as forwards.
import { TOOLS } from './tools-data.js';
import { deskMarkup } from './desk-art.js';

const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const ease = { in: (u) => u * u, out: (u) => 1 - (1 - u) * (1 - u), back: (u) => { const c = 2.2; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); } };
const N = TOOLS.length;

export function setupTabs({ still }){
  const section = document.getElementById('tabs'), stage = document.getElementById('tabs-stage');
  const strip = document.getElementById('tabstrip'), field = document.getElementById('field'), fall = document.getElementById('fall');
  const browser = document.getElementById('browser');
  const tabs = [], desks = [], chips = [];
  TOOLS.forEach((t, i) => {
    const tab = document.createElement('div');
    tab.className = 'tab'; tab.style.setProperty('--c', t.pastel);
    tab.innerHTML = `<img src="/marks/${t.slug}.svg" alt="" width="13" height="13">`;
    strip.appendChild(tab); tabs.push(tab);
    const d = document.createElement('div');
    d.className = 'desk'; d.innerHTML = deskMarkup(t, i); d.style.setProperty('--i', i);
    field.appendChild(d); desks.push(d);
    const c = document.createElement('div');
    c.className = 'chip'; c.style.setProperty('--c', t.pastel); c.innerHTML = `<u></u><img src="/marks/${t.slug}.svg" alt="" width="12" height="12"><b>&times;</b>`;
    fall.appendChild(c); chips.push(c);
  });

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
      // the field widens toward you, but its front row never runs past the screen: every desk stays whole
      const k = phone ? 1.08 : 0.96, fit = (innerWidth - 14) / (cols - 1 + k);
      const spacing = Math.min(bw * (phone ? 0.17 + 0.05 * f : 0.092 + 0.058 * f), fit), dw = spacing * k;
      const y = top + (bot - top) * Math.pow(f, 0.9);
      g.desk.push({ x: W / 2 + (c - (cols - 1) / 2) * spacing, y, w: dw });
    }
    g.lift = Math.min(browser.offsetHeight * 0.45, H * 0.14); g.grow = innerWidth >= 760 ? 0.05 : 0; g.closed = -1;   // on a phone the field already fills the width, so it does not grow
    geo = g;
    desks.forEach((d, i) => { const p = g.desk[i]; d.style.cssText += `;left:${(p.x - p.w / 2).toFixed(1)}px;top:${(p.y - p.w * 0.825).toFixed(1)}px;width:${p.w.toFixed(1)}px;z-index:${Math.round(p.y)}`; });
    shown = -1;
  }

  const start = (i) => 0.02 + (i / N) * 0.68, dur = 0.2;   // the first tab goes at once; the last card lands by 0.9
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
    // the last tab gone, the window has nothing left to show: it closes, and the desks settle up into its place
    const c = ease.out(clamp((p - 0.92) / 0.07));
    if (c !== geo.closed){
      geo.closed = c;
      browser.style.opacity = (1 - c).toFixed(3);
      browser.style.transform = c ? `translateY(${(-14 * c).toFixed(1)}px) scale(${(1 - 0.04 * c).toFixed(3)})` : '';
      browser.style.visibility = c > 0.995 ? 'hidden' : '';
      field.style.transform = c ? `translateY(${(-geo.lift * c).toFixed(1)}px) scale(${(1 + geo.grow * c).toFixed(3)})` : '';
    }
  }
  function loop(){
    raf = 0;
    const r = section.getBoundingClientRect(), vh = innerHeight;
    target = still ? 0.58 : clamp(-r.top / Math.max(r.height - vh, 1));
    // the picture follows the scroll a little late, so the closing has weight
    P += (target - P) * (still ? 1 : 0.14);
    if (Math.abs(target - P) < 0.0006) P = target;
    render(P);
    if (visible && !still) raf = requestAnimationFrame(loop);
  }
  new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; if (visible && !raf) raf = requestAnimationFrame(loop); }).observe(section);
  addEventListener('resize', () => { layout(); if (!raf) raf = requestAnimationFrame(loop); });
  document.fonts.ready.then(() => { layout(); loop(); });
  layout();
  return { render: (p) => { P = target = p; shown = -1; render(p); } };
}
