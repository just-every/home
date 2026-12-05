// "Thirty-five tools. Every one of them yours." The floor plan above hands its tools down: as this section comes up
// under the plan, each tool lifts out of its chair there (the bottom rooms first) and travels into one ring here; then
// ownership runs round the ring. Last, the ring keeps growing: it opens up and new places join it, drawn dashed, each a
// tool still to come (they lead to the suggestion page). Hover names a tool; pressing one stamps it Yours.
import { MARKS, TOOL_NAMES } from '../home/district-data.js';
import { STILL, onScroll, trackProgress, clamp01, span, mix } from './util.js';

const section = document.querySelector('.tools');
const stage = section.querySelector('.tools-stage');
const ring = document.querySelector('.tools-ring');
const more = document.querySelector('.tools-more');
const N = MARKS.length, NEW = 3;
const seatOf = (slug) => document.querySelector(`.depts-plan .seat[data-tool="${slug}"]`);

const tokens = MARKS.map((slug, i) => {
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

let box = 0, boxH = 0, tok = 0, slotsA = [], slotsB = [], from = [];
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
  // where each tool sits in the plan, in the ring's own coordinates as they stand before the stage sticks (until
  // then the plan and the ring scroll together, so the offset holds for the whole hand-over)
  const rr = ring.getBoundingClientRect(), sr = stage.getBoundingClientRect(), top = section.getBoundingClientRect().top + rr.top - sr.top;
  from = MARKS.map((slug) => {
    const seat = seatOf(slug), b = seat && seat.getBoundingClientRect();
    return b ? { seat, x: b.left + b.width / 2 - rr.left, y: b.top + b.height / 2 - top, s: b.width / tok } : null;
  });
}

const place = (t, x, y, rot, sc) => {
  t.style.transform = `translate(${(x - tok / 2).toFixed(1)}px, ${(y - tok / 2).toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
};

// enter: 0 as the section's top comes up from the bottom of the window, 1 as its stage sticks; run: through the
// stage. The tools travel from the plan while the section comes in (the ring is whole by the time the stage holds),
// ownership runs round once it holds, and then the ring grows.
function draw(enter, run){
  const sweep = clamp01((run - 0.04) / 0.5); // ownership runs round
  const grow = span(run, 0.6, 0.88);         // the ring makes room and the places still to come join it
  const cx = box / 2, cy = boxH / 2;
  const roomy = grow * grow * (3 - 2 * grow);
  let home = 0;
  tokens.forEach((t, i) => {
    const f = from[i], d = (N - 1 - i) / N * 0.4;            // the bottom rooms let theirs go first
    const k = STILL || !f ? 1 : span(enter, d, d + 0.42);
    const x1 = mix(slotsA[i][0], slotsB[i][0], roomy), y1 = mix(slotsA[i][1], slotsB[i][1], roomy);
    if (k >= 1) place(t, x1, y1, 0, 1);
    else {
      // a shallow arc out of the chair and down into the ring, growing to its full size on the way
      const lift = Math.sin(Math.PI * k) * Math.min(160, Math.abs(y1 - f.y) * 0.12);
      place(t, mix(f.x, x1, k), mix(f.y, y1, k) - lift, 0, mix(f.s, 1, k));
    }
    // the hand-over: the tool is either in its chair in the plan or on its way here, never both
    const gone = k > 0;
    t.style.visibility = gone ? 'visible' : 'hidden';
    if (f && !STILL) f.seat.style.visibility = gone ? 'hidden' : 'visible';
    if (k >= 1) home++;
    const own = clamp01((sweep * (N + 3) - i) / 3);
    t.style.setProperty('--own', own.toFixed(3));
  });
  // each new place comes in from just outside the ring, one after another, and settles into the gap made for it
  fresh.forEach((t, j) => {
    const e = span(grow, 0.3 + 0.2 * j, 0.7 + 0.1 * j), [bx, by] = slotsB[N + j];
    const out = 1 + 0.35 * (1 - e) * (1 - e);
    place(t, cx + (bx - cx) * out, cy + (by - cy) * out, 0, mix(0.5, 1, e));
    t.style.opacity = e.toFixed(3);
    t.style.visibility = e > 0.01 ? 'visible' : 'hidden';
  });
  ring.style.setProperty('--sweep', (sweep * 360).toFixed(1) + 'deg');
  ring.classList.toggle('closed', home === N);
  more.classList.toggle('on', grow > 0.6);
}

measure();
let last = '';
const update = () => {
  const e = clamp01(1 - section.getBoundingClientRect().top / innerHeight), r = trackProgress(section);
  const key = e.toFixed(3) + r.toFixed(3);
  if (key !== last){ last = key; draw(e, r); }
};
// the plan redraws itself on resize (depts.js): measure once both have settled
addEventListener('resize', () => requestAnimationFrame(() => { measure(); last = ''; if (STILL) draw(1, 1); else update(); }));
document.fonts.ready.then(() => { measure(); last = ''; if (STILL) draw(1, 1); else update(); });
if (STILL) draw(1, 1);
else onScroll(update);
