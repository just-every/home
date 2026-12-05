// The crowded screen: paper list cards, renewal notices, slivers of browser windows and thirty-five tabs,
// laid out from a seed over the hero, each one an element the throw can lift off.
// The pile presses in from every side with its heaviest masses either side of a clear middle: the words and the
// switch are never under it, only its edges touch their padding.
import { TOOLS } from './tools-data.js';
import { LIST_ITEMS, NOTICES, STICKIES, STICKY_PAPER, rng, wash, vivid } from './crowd-data.js';
import { cardHTML, stickyHTML, receiptHTML, envelopeHTML, noticeHTML } from './crowd-art.js';

const phone = () => innerWidth < 760;

function el(cls, html, vars){
  const e = document.createElement('div');
  e.className = 'item ' + cls;
  if (html) e.innerHTML = html;
  for (const k in vars) e.style.setProperty(k, vars[k]);
  return e;
}

// every piece sways a little on its own clock (CSS, so it costs nothing while the pile waits)
function sway(e, r, k = 1){
  e.style.setProperty('--sx', ((0.5 + r() * 1.1) * k).toFixed(2) + 'px');
  e.style.setProperty('--sy', ((0.4 + r() * 0.9) * k).toFixed(2) + 'px');
  e.style.setProperty('--sr', ((0.25 + r() * 0.6) * k).toFixed(2) + 'deg');
  e.style.setProperty('--sd', (1.5 + r() * 1.7).toFixed(2) + 's');
  e.style.setProperty('--sdl', (-r() * 3).toFixed(2) + 's');
}

export function buildCrowd(back, front){
  const r = rng(7), small = phone(), items = [];
  const bar = document.createElement('div');
  bar.className = 'tabbar';
  back.appendChild(bar);
  const add = (node, kind, extra) => { back.appendChild(node); sway(node, r, kind === 'tab' ? 0 : 1); const it = { el: node, kind, rot: 0, c: '#cfccf4', jit: 1, ...extra }; items.push(it); return it; };
  // the last few keep arriving on top of the pile while you look at it
  const nCards = small ? 30 : 76, late = small ? 8 : 18;
  for (let i = 0; i < nCards; i++){
    const tool = TOOLS[Math.floor(r() * TOOLS.length)];
    const text = LIST_ITEMS[i % LIST_ITEMS.length];
    const w = (small ? 132 : 172) * (0.86 + r() * 0.3);
    add(el('card', cardHTML(text, r), { '--c': wash(tool.pastel), '--w': w + 'px' }), 'card', { c: tool.pastel, rot: (r() - 0.5) * 18, grid: i, late: i >= nCards - late });
  }
  for (let i = 0; i < (small ? 5 : 11); i++){
    const paper = STICKY_PAPER[i % STICKY_PAPER.length];
    add(el('sticky', stickyHTML(STICKIES[i % STICKIES.length]), { '--c': paper, '--w': (small ? 96 : 118) + 'px' }), 'sticky', { c: paper, rot: (r() - 0.5) * 16, late: i % 4 === 3 });
  }
  for (let i = 0; i < (small ? 3 : 8); i++){
    add(el('receipt', receiptHTML(), { '--w': (small ? 62 : 76) + 'px', '--h': (small ? 104 : 128) + 'px' }), 'receipt', { c: '#d9dfe6', rot: (r() - 0.5) * 22 });
  }
  for (let i = 0; i < (small ? 3 : 8); i++){
    const tool = TOOLS[Math.floor(r() * TOOLS.length)];
    add(el('envelope', envelopeHTML(), { '--w': (small ? 116 : 146) + 'px', '--s': wash(tool.pastel, 0.9) }), 'envelope', { c: tool.pastel, rot: (r() - 0.5) * 16 });
  }
  for (let i = 0; i < (small ? 6 : 12); i++){
    const tool = TOOLS[Math.floor(r() * TOOLS.length)];
    add(el('notice', noticeHTML(NOTICES[i % NOTICES.length]), { '--w': (small ? 128 : 162) + 'px' }), 'notice', { c: tool.pastel, rot: (r() - 0.5) * 14 });
  }
  const nSl = small ? 4 : 9;
  for (let i = 0; i < nSl; i++){
    const w = (small ? 150 : 220) * (0.8 + r() * 0.4);
    add(el('sliver', '<i></i><i></i><i></i><i></i>', { '--w': w + 'px', '--h': '30px' }), 'sliver', { c: '#cdd3dc', rot: (r() - 0.5) * 20 });
  }
  for (let i = 0; i < TOOLS.length; i++){
    const t = TOOLS[i];
    add(el('tabx', '', { '--c': wash(t.pastel, 0.55), '--f': vivid(t.pastel), '--w': '0px' }), 'tab', { c: t.pastel, rot: 0, strip: i, jit: 0.3 });
  }
  return { items, bar, layers: { back, front } };
}

// the box an item's rotated rectangle covers
function reach(it, x, y){
  const a = (it.rot * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const hw = (it.w * c + it.h * s) / 2, hh = (it.w * s + it.h * c) / 2;
  return { l: x - hw, r: x + hw, t: y - hh, b: y + hh };
}
const hits = (b, k) => b.l < k.right && b.r > k.left && b.t < k.bottom && b.b > k.top;

// place everything for a hero of W x H. keep: boxes in hero coordinates the pile must stay off (the words, the switch)
export function layoutCrowd(crowd, W, H, keep, top){
  const r = rng(11), small = W < 760;
  const { items } = crowd;
  const tabs = items.filter((i) => i.kind === 'tab'), rest = items.filter((i) => i.kind !== 'tab');
  // thirty-five tabs: one strip just under the header's items (`top`, in hero px); two rows on a phone
  const rows = small ? 2 : 1, per = Math.ceil(tabs.length / rows), tw = W / per + 3, TH = 26;
  crowd.bar.style.cssText = `top:${top}px;height:${rows * (TH + 3) + 3}px`;
  tabs.forEach((it) => {
    it.el.style.setProperty('--w', tw + 'px');
    it.row = Math.floor(it.strip / per);
    it.x = ((it.strip % per) + 0.5) * (W / per); it.y = top + 4 + TH / 2 + it.row * (TH + 3); it.w = tw; it.h = TH;
  });
  const stripBottom = top + rows * (TH + 3) + 3;
  const padded = keep.map((k) => ({ left: k.left - 6, right: k.right + 6, top: k.top - 5, bottom: k.bottom + 5 }));
  // the zones the pile gathers in, as fractions of the hero: [x0, x1, y0, y1, weight]
  const Z = small
    ? [[-0.1, 0.3, 0.2, 1.02, 0.26], [0.7, 1.1, 0.2, 1.02, 0.26], [-0.05, 1.05, 0.72, 1.05, 0.42], [-0.05, 1.05, 0.0, 1.0, 0.06]]
    : [[-0.06, 0.225, 0.04, 1.04, 0.33], [0.775, 1.06, 0.04, 1.04, 0.33], [0.08, 0.92, 0.8, 1.06, 0.26], [0.2, 0.8, 0.1, 0.25, 0.08], [0, 1, 0, 1, 0.1]];
  const tot = Z.reduce((a, z) => a + z[4], 0);
  const zone = () => { let u = r() * tot; for (const z of Z){ if ((u -= z[4]) <= 0) return z; } return Z[0]; };
  const placed = [];
  const rank = (i) => (i.late ? 2 : i.kind === 'card' ? 0 : 1);
  const order = rest.slice().sort((a, b) => rank(a) - rank(b));
  for (const it of order){
    it.w = it.el.offsetWidth; it.h = it.el.offsetHeight;
    let best = null, bestScore = -1;
    for (let k = 0; k < 24; k++){
      const z = zone();
      const x = (z[0] + r() * (z[1] - z[0])) * W, y = Math.max((z[2] + r() * (z[3] - z[2])) * H, stripBottom + it.h * 0.5 + 6);
      const b = reach(it, x, y);
      if (padded.some((p) => hits(b, p))) continue;
      // keep the cleared middle open and the masses dense: prefer spots that overlap what is already there
      let near = 0;
      for (const p of placed) if (hits(b, { left: p.l + 14, right: p.r - 14, top: p.t + 10, bottom: p.b - 10 })) near++;
      const score = -Math.abs(near - 1.7) + r() * 0.6;
      if (score > bestScore){ bestScore = score; best = { x, y, b }; }
    }
    // no room in its zones: it goes over a side edge, still clear of the words and the switch, or failing that along the bottom
    for (let k = 0; k < 40 && !best; k++){
      const x = (r() < 0.5 ? -0.02 : 1.02) * W, y = (0.2 + r() * 0.85) * H, b = reach(it, x, y);
      if (!padded.some((p) => hits(b, p))) best = { x, y, b };
    }
    if (!best){ const x = r() * W, y = H * (0.98 + r() * 0.06); best = { x, y, b: reach(it, x, y) }; }
    it.x = best.x; it.y = best.y; placed.push(best.b);
    // the pile lies over the edges of the padding, not the words: its layer is free
    const layer = it.late || r() < 0.45 ? crowd.layers.front : crowd.layers.back;
    if (it.el.parentNode !== layer) layer.appendChild(it.el);
    it.el.style.zIndex = it.late ? 61 + Math.floor(r() * 6) : 1 + Math.floor(r() * 60);
    it.dx = 0; it.dy = 0; it.dr = 0;
  }
  for (const it of tabs){
    const layer = crowd.layers.front;
    if (it.el.parentNode !== layer) layer.appendChild(it.el);
    it.el.style.zIndex = 70; it.dx = 0; it.dy = 0; it.dr = 0;
  }
  if (crowd.bar.parentNode !== crowd.layers.front) crowd.layers.front.insertBefore(crowd.bar, crowd.layers.front.firstChild);
  crowd.bar.style.zIndex = 69;
}
