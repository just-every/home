// The plug and its socket (the inked drawing inline in the page, from stop-paying-rent's plug-art.svg): the visitor
// grabs the plug and pulls it along its own axis out of the socket. It is held by the pins at first (it moves at a
// fraction of the pointer), comes free with a pop and a spark once the pins clear, follows the hand, and on release
// settles out on its cable with a small overshoot and drop. A click, Enter or Space pulls it in one tug.
const AX = { x: 122.5, y: 67.8 };          // art units the plug travels from seated to out (#plug's pull axis)
const LEN = Math.hypot(AX.x, AX.y);
const UX = AX.x / LEN, UY = AX.y / LEN;
const HOLD = 0.45;                         // while seated the plug moves this fraction of the pointer
const CLEAR = 0.3;                         // the pins clear the socket here (fraction of the axis)
const DROP = 18;                           // art units it sinks on its cable once out
const SHADOW = { x: -71, y: 121 };         // how far its shadow on the wall slides as it comes 55 mm off the wall
const VIEW_W = 480;                        // the width of the drawing's viewBox, art units

// still: no spring, the plug moves in one step (reduced motion)
export function mountPlug({ wall, art, grab, onPull, still }){
  const plug = art.querySelector('#plug');
  const shadow = art.querySelector('#plug-shadow');
  const spring = (k, z) => ({ k, c: 2 * Math.sqrt(k) * z });
  const SOFT = spring(170, 0.5), FIRM = spring(700, 0.95);
  let t = 0, vt = 0, tT = 0, drop = 0, vd = 0, dT = 0, sp = SOFT;
  let pulled = false, drag = null, raf = 0, last = 0;

  function render(){
    const k = art.clientWidth / VIEW_W;
    plug.setAttribute('transform', `translate(${(AX.x * t).toFixed(2)} ${(AX.y * t + drop).toFixed(2)}) rotate(${(drop * 0.22).toFixed(2)} 230 200)`);
    // its shadow slides down and away and fades as the plug leaves the wall
    const ts = Math.max(t, 0);
    shadow.setAttribute('transform', `translate(${((AX.x + SHADOW.x) * ts).toFixed(2)} ${((AX.y + SHADOW.y) * ts + drop).toFixed(2)})`);
    shadow.setAttribute('opacity', (0.55 * (1 - Math.min(ts / 0.8, 1))).toFixed(3));
    grab.style.transform = `translate(${(AX.x * t * k).toFixed(1)}px, ${((AX.y * t + drop) * k).toFixed(1)}px)`;
  }
  function tick(now){
    raf = 0;
    const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
    vt += (sp.k * (tT - t) - sp.c * vt) * dt; t += vt * dt;
    vd += (160 * (dT - drop) - 2 * Math.sqrt(160) * 0.45 * vd) * dt; drop += vd * dt;
    render();
    const moving = Math.abs(tT - t) > 1e-3 || Math.abs(vt) > 1e-3 || Math.abs(dT - drop) > 0.05 || Math.abs(vd) > 0.05;
    if (moving || drag) raf = requestAnimationFrame(tick);
    else { t = tT; drop = dT; render(); }
  }
  const kick = () => { if (!raf){ last = performance.now(); raf = requestAnimationFrame(tick); } };

  function pull(){
    if (pulled) return;
    pulled = true;
    wall.classList.remove('is-sparked'); void wall.offsetWidth; wall.classList.add('is-sparked');
    onPull();
  }
  // out in one tug: a small push in, then out and down onto its cable
  function tug(){
    if (pulled) return;
    pull();
    if (still){ t = tT = 1; drop = dT = DROP; vt = vd = 0; render(); return; }
    sp = SOFT; vt = -0.6; tT = 1; dT = DROP;
    kick();
  }

  grab.addEventListener('pointerdown', (e) => {
    if (still) return;
    grab.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, t0: t, moved: 0 };
    sp = FIRM; kick();
  });
  grab.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const k = art.clientWidth / VIEW_W;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
    const raw = drag.t0 + (dx * UX + dy * UY) / (LEN * k);
    if (!pulled){
      tT = Math.max(-0.02, raw * HOLD);
      // the pins clear: it pops free to where the hand is
      if (tT >= CLEAR){ pull(); tT = Math.max(raw, CLEAR + 0.12); }
    } else tT = Math.min(Math.max(raw, 0.15), 1.25);
    kick();
  });
  const end = () => {
    if (!drag) return;
    const { moved } = drag;
    drag = null;
    sp = SOFT;
    if (!pulled && moved < 6) tug();
    else if (!pulled) tT = 0;
    else { tT = 1; dT = DROP; }
    kick();
  };
  grab.addEventListener('pointerup', end);
  grab.addEventListener('pointercancel', end);
  grab.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); tug(); } });
  if (still) grab.addEventListener('click', tug);
  new ResizeObserver(render).observe(art);

  render();
  return {
    reset(){
      pulled = false; drag = null; sp = SOFT; tT = 0; dT = 0; wall.classList.remove('is-sparked');
      if (still){ t = 0; drop = 0; vt = vd = 0; render(); } else kick();
    },
  };
}
