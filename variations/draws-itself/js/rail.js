// The requests rail under the headline: far more than three things to ask for, on one line across the page. It loops
// without a seam (a second, hidden copy follows the first) and can be dragged, swiped (with a flick's run-on) or
// scrolled sideways; a request reached by keyboard comes fully into view.
// - With a mouse it drifts slowly by once the hall has drawn itself, and stops under the pointer or on focus.
// - On a touch screen it never moves by itself, so a first tap never lands on a moving target: it nudges once to
//   show it moves, and an arrow chip at its end steps it on.
// - Still frames and reduced motion keep it in place and let it scroll natively; the arrow steps it there too.
const SPEED = 24;        // px per second at full drift
const START = 4.2;       // seconds after load before it drifts (or, on touch, nudges)
const FADE = 30;         // px of the left edge that fades once it has moved
const NUDGE = 84;        // px the touch rail shows itself moving by, once

export function setupRail({ still }){
  const rail = document.querySelector('.asks');
  const track = rail && rail.querySelector('.asks-track');
  const next = document.querySelector('.asks-next');
  if (!track) return;
  const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
  if (still){
    rail.classList.add('is-still');
    next.hidden = false; next.parentElement.classList.add('has-next');
    next.addEventListener('click', () => rail.scrollBy({ left: rail.clientWidth * 0.6 }));
    const end = () => { next.classList.toggle('is-end', rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4); };
    rail.addEventListener('scroll', end, { passive: true });
    end();
    return;
  }
  const originals = [...track.children];
  for (const b of originals){
    const c = b.cloneNode(true);
    c.tabIndex = -1;
    c.setAttribute('aria-hidden', 'true');
    track.append(c);
  }
  const loop = () => track.children[originals.length].offsetLeft - track.children[0].offsetLeft;
  let L = loop(), x = 0, v = 0, fling = 0, aim = null, hover = false, focus = false, hold = 0, faded = false;
  let drag = null, moved = 0, last = performance.now(), nudged = false;
  const t0 = last;
  const wrap = () => {
    const k = x >= L ? -L : x < 0 ? L : 0;
    if (k){ x += k; if (aim !== null) aim += k; }
  };
  const pose = () => {
    track.style.transform = `translate3d(${(-x).toFixed(2)}px, 0, 0)`;
    if (!faded && x > FADE){ faded = true; rail.classList.add('is-moving'); }
  };
  // ease to a place (the touch rail's nudge and its arrow's steps)
  const glide = (to) => { aim = to; fling = 0; };

  function tick(now){
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.05);
    last = now;
    const age = (now - t0) / 1000;
    if (!drag){
      if (aim !== null){
        x += (aim - x) * (1 - Math.exp(-dt * 3.2));
        if (Math.abs(aim - x) < 0.3){ x = aim; aim = null; }
        wrap(); pose();
      } else if (Math.abs(fling) > 2){
        x += fling * dt; fling *= Math.exp(-dt * 3.5); wrap(); pose();
      } else if (!touch){
        // ease into the drift and out of it, never a jolt
        const go = !hover && !focus && now > hold && age > START;
        v += ((go ? SPEED : 0) - v) * (1 - Math.exp(-dt * (go ? 1.2 : 6)));
        if (v > 0.01){ x += v * dt; wrap(); pose(); }
      }
    }
    if (touch && !nudged && age > START && now > hold){
      nudged = true;
      glide(x + NUDGE);
      setTimeout(() => { if (!drag && aim === null) glide(x - NUDGE * 0.7); }, 1300);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  if (touch){
    next.hidden = false; next.parentElement.classList.add('has-next');
    next.addEventListener('click', () => { nudged = true; glide((aim ?? x) + rail.clientWidth * 0.6); });
  }
  rail.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hover = true; });
  rail.addEventListener('pointerleave', () => { hover = false; });
  rail.addEventListener('focusin', (e) => {
    focus = true;
    const b = e.target.closest('.ask');
    if (!b) return;
    const left = b.offsetLeft - x, right = left + b.offsetWidth, w = rail.clientWidth;
    if (left < 8) x += left - 8; else if (right > w - 48) x += right - (w - 48);
    aim = null; wrap(); pose();
  });
  rail.addEventListener('focusout', () => { focus = false; hold = performance.now() + 1500; });
  // drag or swipe sideways, with a flick's run-on; a drag is not a press
  let vx = 0, lx = 0, lt = 0;
  rail.addEventListener('pointerdown', (e) => {
    drag = { id: e.pointerId, x: e.clientX, from: x }; moved = 0; aim = null; fling = 0; nudged = true;
    vx = 0; lx = e.clientX; lt = performance.now();
  });
  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    moved = Math.max(moved, Math.abs(e.clientX - drag.x));
    const now = performance.now(), dtm = Math.max(now - lt, 1);
    vx = vx * 0.6 + ((lx - e.clientX) / dtm) * 1000 * 0.4; lx = e.clientX; lt = now;
    if (moved > 6){ x = drag.from - (e.clientX - drag.x); wrap(); pose(); rail.classList.add('is-dragging'); }
  });
  const end = () => {
    if (!drag) return;
    drag = null; hold = performance.now() + 2500; rail.classList.remove('is-dragging');
    if (moved > 6 && performance.now() - lt < 90) fling = Math.max(-2600, Math.min(2600, vx));
  };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  rail.addEventListener('click', (e) => { if (moved > 6){ e.stopPropagation(); e.preventDefault(); moved = 0; } }, true);
  // a sideways wheel or trackpad swipe scrolls it
  rail.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    x += e.deltaX; aim = null; wrap(); pose(); hold = performance.now() + 2500;
  }, { passive: false });
  addEventListener('resize', () => { L = loop(); wrap(); pose(); });
}
