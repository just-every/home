// "Change anything. It's yours.": the support desk, finished, with its layout guides left in. Drag a guide (or focus
// its handle and use the arrow keys) and the screen re-lays itself around it, then re-inks.
import { makeScreen } from './screen/render.js';
import { WIDE } from './screen/specs.js';
import { PHONE } from './screen/phone.js';

export function setupChange({ still }){
  const stage = document.getElementById('change-stage');
  const frame = innerWidth < 760 ? PHONE : WIDE;
  const screen = makeScreen(stage, { tilt: '', frame });
  const L = { ...frame.layout };
  screen.build(frame.tools.support, L);
  screen.set(still ? 1 : 0);

  // handles: the frame's guides (wide: two column guides and the row guide; narrow: the row guide)
  const handles = frame.handles.map((h) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `guide-handle is-${h.axis}`;
    b.setAttribute('aria-label', `${h.label}: drag, or use the arrow keys`);
    b.innerHTML = '<span></span>';
    stage.append(b);
    return { ...h, el: b };
  });
  const clampKey = (k, v) => {
    const [lo, hi] = frame.limits[k];
    return Math.round(frame.clamp(k, Math.min(Math.max(v, lo), hi), L));
  };
  function place(){
    const r = stage.getBoundingClientRect();
    for (const h of handles){
      const [x, y] = screen.toClient(...h.at(L));
      h.el.style.transform = `translate3d(${(x - r.left).toFixed(1)}px, ${(y - r.top).toFixed(1)}px, 0)`;
    }
  }
  let raf = 0, inkFrom = 0, inkT = 0;
  function relayout(){
    screen.build(frame.tools.support, L);
    screen.set(1);
    place();
  }
  // after a change: the screen re-inks (colour and words run again over the new layout)
  function reink(){
    inkT = performance.now(); inkFrom = 0.5;
    if (still) return;
    const run = (now) => {
      const v = Math.min(inkFrom + (now - inkT) / 1000 / 1.1 * (1 - inkFrom), 1);
      screen.set(v);
      if (v < 1) requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  }
  for (const h of handles){
    let drag = false;
    h.el.addEventListener('pointerdown', (e) => { drag = true; h.el.setPointerCapture(e.pointerId); stage.classList.add('is-dragging'); e.preventDefault(); });
    h.el.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const [lx, ly] = screen.toLocal(e.clientX, e.clientY);
      L[h.key] = clampKey(h.key, h.from(lx, ly, L));
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; relayout(); });
    });
    const end = () => { if (!drag) return; drag = false; stage.classList.remove('is-dragging'); reink(); };
    h.el.addEventListener('pointerup', end);
    h.el.addEventListener('pointercancel', end);
    h.el.addEventListener('keydown', (e) => {
      const d = (h.axis === 'x' ? { ArrowLeft: -20, ArrowRight: 20 } : { ArrowUp: -8, ArrowDown: 8 })[e.key];
      if (!d) return;
      e.preventDefault();
      L[h.key] = clampKey(h.key, L[h.key] + d);
      relayout(); reink();
    });
  }
  addEventListener('resize', place);
  addEventListener('scroll', place, { passive: true });

  // on first sight: draw it, then nudge the first guide so it is plain the guides move
  let seen = false;
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting || seen) return;
    seen = true;
    place();
    if (still) return;
    const t0 = performance.now();
    const run = (now) => {
      const v = Math.min((now - t0) / 1000 / 2.2, 1);
      screen.set(v);
      place();
      if (v < 1) requestAnimationFrame(run);
      else handles[frame.hint].el.classList.add('is-hint');
    };
    requestAnimationFrame(run);
  }, { threshold: 0.4 }).observe(stage);
  place();
  // for capture scripts: set the layout directly
  window.__change = { set(o){ for (const k in o) if (k in L) L[k] = clampKey(k, o[k]); relayout(); }, layout: () => ({ ...L }) };
}
