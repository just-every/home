// The board's lanes (lifted from stop-paying-rent's plug-lanes.js): each tool's work as cards that arrive beside its
// tile and step along the lane.
// The lane only ever shows whole cards: the card that no longer fits at the right fades out, then the cards slide over
// and uncover the new one at the left edge (no card is ever cut by the lane's edge).
const STEP = 760;          // ms for one step: the outgoing card fades in the first third, then everything slides
const OUT = 0.33;

function card(text){
  const c = document.createElement('span');
  c.className = 'pl-card';
  c.textContent = text;
  return c;
}

// cards that no longer fit inside the track (whole) are hidden at once (setup, resize) or faded and removed (a step)
function overflowing(track){
  const w = track.clientWidth - 2;   // inside the track's padding, which keeps each card's inked ring clear of its edge
  return [...track.children].filter((c) => !c.dataset.gone && c.offsetLeft + c.offsetWidth > w + 0.5);
}

function lane(track, jobs){
  let n = 0;
  const next = () => jobs[n++ % jobs.length];
  // fill: whole cards only
  const fill = () => {
    track.replaceChildren();
    for (let k = 0; k < 8; k++) track.append(card(next()));
    overflowing(track).forEach((c) => c.remove());
  };
  const step = () => {
    const kids = [...track.children];
    const before = new Map(kids.map((c) => [c, c.offsetLeft]));
    const fresh = card(next());
    track.prepend(fresh);
    const out = overflowing(track);
    out.forEach((c) => { c.dataset.gone = '1'; });
    const ease = 'cubic-bezier(.3, .7, .25, 1)';
    for (const c of kids){
      const dx = before.get(c) - c.offsetLeft;
      if (out.includes(c)){
        c.animate([{ transform: `translateX(${dx}px)`, opacity: 1 }, { transform: `translateX(${dx}px)`, opacity: 0, offset: OUT }, { transform: `translateX(${dx}px)`, opacity: 0 }],
          { duration: STEP, easing: 'linear' }).finished.then(() => c.remove());
      } else {
        c.animate([{ transform: `translateX(${dx}px)` }, { transform: `translateX(${dx}px)`, offset: OUT, easing: ease }, { transform: 'none' }], { duration: STEP });
      }
    }
    // the new card lies under the others (their paper is opaque) and is uncovered as they slide off it
    fresh.style.zIndex = '0';
    fresh.animate([{ opacity: 0 }, { opacity: 0, offset: OUT }, { opacity: 1, offset: OUT + 0.2 }, { opacity: 1 }], { duration: STEP })
      .finished.then(() => { fresh.style.zIndex = ''; });
  };
  return { fill, step };
}

// board: the lanes' parent; jobsFor(slug): that lane's job names; still: whole cards, no motion
export function runLanes(board, jobsFor, { still }){
  const lanes = [...board.querySelectorAll('.pl-lane')].map((el, i) => ({ i, ...lane(el.querySelector('.pl-track'), jobsFor(el.dataset.slug)) }));
  const fillAll = () => lanes.forEach((l) => l.fill());
  fillAll();
  document.fonts.ready.then(fillAll);
  let w = board.clientWidth;
  new ResizeObserver(() => { if (board.clientWidth !== w){ w = board.clientWidth; fillAll(); } }).observe(board);
  if (still) return;
  // each lane on its own beat, staggered, and only while the board is on screen
  let on = false;
  const timers = new Map();
  const beat = (l) => 1700 + ((l.i * 7) % 5) * 260;
  const tick = (l) => {
    if (!on){ timers.delete(l); return; }
    l.step();
    timers.set(l, setTimeout(() => tick(l), beat(l)));
  };
  new IntersectionObserver((e) => {
    on = e[e.length - 1].isIntersecting;
    if (on) lanes.forEach((l) => { if (!timers.has(l)) timers.set(l, setTimeout(() => tick(l), 300 + l.i * 210)); });
  }).observe(board);
}
