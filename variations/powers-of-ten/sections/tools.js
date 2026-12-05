// "Thirty-five tools. Every one of them yours." The thirty-five marks come in from wherever they were scattered,
// grey, and close into one ring; then ownership runs round it and each one takes its own colour, and the heading's
// second line lights up. Last, the ring keeps growing: it opens up and new places join it, drawn dashed, each a tool
// still to come (they lead to the suggestion page). Hover names a tool; pressing one stamps it Yours.
import { MARKS, TOOL_NAMES } from '../home/district-data.js';
import { STILL, onScroll, trackProgress, clamp01, span, mix } from './util.js';

const section = document.querySelector('.tools');
const ring = document.querySelector('.tools-ring');
const second = document.querySelector('.tools-head .own');
const more = document.querySelector('.tools-more');
const N = MARKS.length, NEW = 3;

// a fixed scatter: where each tool was before (golden-angle spiral, pushed out and jittered)
const hash = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const scatter = MARKS.map((_, i) => {
  const a = i * 2.39996 + 0.6, r = 0.35 + 0.75 * Math.sqrt((i + 0.5) / N);
  return [Math.cos(a) * r * 1.25 + (hash(i, 1) - 0.5) * 0.25, Math.sin(a) * r + (hash(i, 2) - 0.5) * 0.25, (hash(i, 3) - 0.5) * 50];
});

const tokens = MARKS.map((slug) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tool';
  b.innerHTML = `<img src="/marks/${slug}.svg" alt="" width="64" height="64" loading="lazy"><span class="tool-name">${TOOL_NAMES[slug]}</span><span class="tool-yours" aria-hidden="true">Yours</span>`;
  b.setAttribute('aria-label', `${TOOL_NAMES[slug]}, yours`);
  b.addEventListener('click', () => { b.classList.remove('stamp'); void b.offsetWidth; b.classList.add('stamp'); });
  ring.appendChild(b);
  return b;
});

// tools still to come: dashed places that join the ring once it is yours
const fresh = [...Array(NEW)].map(() => {
  const a = document.createElement('a');
  a.className = 'tool tool-new';
  a.href = '/tools/suggest/';
  a.innerHTML = '<span class="tool-plus" aria-hidden="true"></span><span class="tool-name">Suggest a tool</span>';
  a.setAttribute('aria-label', 'A tool still to come: suggest one');
  ring.appendChild(a);
  return a;
});

let box = 0, boxH = 0, tok = 0, slotsA = [], slotsB = [];
// the ring's places: a circle on wide screens; on the phone an upright oval that fills the stage, the tokens spaced
// evenly along it by arc length. Two sets: the thirty-five, and the ring grown by the places still to come
function measure(){
  box = ring.clientWidth; boxH = ring.clientHeight || box;
  tok = parseFloat(getComputedStyle(ring).getPropertyValue('--tok')) || 60;
  const rx = box / 2 - tok / 2 - 4, ry = boxH / 2 - tok / 2 - 4, M = 720;
  const acc = [0];
  for (let k = 1; k <= M; k++){
    const a0 = -Math.PI / 2 + ((k - 1) / M) * Math.PI * 2, a1 = -Math.PI / 2 + (k / M) * Math.PI * 2;
    acc.push(acc[k - 1] + Math.hypot(rx * (Math.cos(a1) - Math.cos(a0)), ry * (Math.sin(a1) - Math.sin(a0))));
  }
  const places = (n) => [...Array(n)].map((_, i) => {
    const want = (i / n) * acc[M];
    let k = 1; while (k < M && acc[k] < want) k++;
    const a = -Math.PI / 2 + ((k - 1 + (want - acc[k - 1]) / Math.max(acc[k] - acc[k - 1], 1e-6)) / M) * Math.PI * 2;
    return [box / 2 + Math.cos(a) * rx, boxH / 2 + Math.sin(a) * ry];
  });
  slotsA = places(N); slotsB = places(N + NEW);
}

const place = (t, x, y, rot, sc) => {
  t.style.transform = `translate(${(x - tok / 2).toFixed(1)}px, ${(y - tok / 2).toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
};

// t: through the stage, 0 as it sticks, 1 as it lets go. The first three quarters are the ring becoming yours, on
// the same beat as before the ring grew (q: the tools gather over its first half, ownership runs round after); then
// the ring grows, and a short hold before the stage lets go.
function draw(t){
  const q = clamp01((t - 0.045) / 0.745);
  const gather = span(q, 0.0, 0.5);         // scattered -> ring
  const sweep = clamp01((q - 0.52) / 0.36); // ownership runs round
  const grow = span(t, 0.74, 0.93);         // the ring makes room and the places still to come join it
  const roomy = grow * grow * (3 - 2 * grow);
  const cx = box / 2, cy = boxH / 2;
  tokens.forEach((el, i) => {
    const k = span(gather, i / N * 0.35, i / N * 0.35 + 0.65);
    const s = scatter[i];
    const x1 = mix(slotsA[i][0], slotsB[i][0], roomy), y1 = mix(slotsA[i][1], slotsB[i][1], roomy);
    place(el, mix(cx + s[0] * box * 0.44, x1, k), mix(cy + s[1] * boxH * 0.44, y1, k), mix(s[2], 0, k), mix(0.72, 1, k));
    el.style.setProperty('--own', clamp01((sweep * (N + 3) - i) / 3).toFixed(3));
  });
  // each new place comes in from just outside the ring, one after another, and settles into the gap made for it
  fresh.forEach((el, j) => {
    const e = span(grow, 0.3 + 0.2 * j, 0.7 + 0.1 * j), [bx, by] = slotsB[N + j];
    const out = 1 + 0.35 * (1 - e) * (1 - e);
    place(el, cx + (bx - cx) * out, cy + (by - cy) * out, 0, mix(0.5, 1, e));
    el.style.opacity = e.toFixed(3);
    el.style.visibility = e > 0.01 ? 'visible' : 'hidden';
  });
  ring.style.setProperty('--sweep', (sweep * 360).toFixed(1) + 'deg');
  ring.classList.toggle('closed', gather > 0.98);
  second.style.opacity = (0.28 + 0.72 * span(sweep, 0.6, 1)).toFixed(3);
  more.classList.toggle('on', grow > 0.6);
}

let last = -1;
const update = () => {
  const t = Math.round(trackProgress(section) * 1000) / 1000;
  if (t !== last){ last = t; draw(t); }
};
const redraw = () => { measure(); last = -1; if (STILL) draw(1); else update(); };
measure();
addEventListener('resize', redraw);
document.fonts.ready.then(redraw);
if (STILL) draw(1);
else onScroll(update);
