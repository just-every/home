// Taking hold of the lever. Press the grip or the stick and the handle is in your hand at once; press anywhere else
// on the plate and pull sideways and the handle comes to your hand (with its weight) and follows it. A press that
// does not pull is a tap: on a department or an end it is that button's click; on the groove or the bare plate it
// sends the handle to the nearest notch. Touch scrolls the page vertically from the plate (pan-y) but the grip itself
// never scrolls.
const PULL = 6;   // px of sideways travel before a press becomes a pull

// root: .lever; track: the groove's slider; motion: lever-motion; n: notches; onTake(): first touch of any kind
export function setupGrab(root, { track, motion, n, onTake }){
  let g = null, swallowUntil = 0;
  const xToP = (x) => { const t = track.getBoundingClientRect(); return (x - t.left) / t.width; };
  const onHandle = (e) => !!e.target.closest('.grip, .stick');

  function take(e){
    g.pulling = true;
    root.setPointerCapture(e.pointerId);
    root.classList.add('is-dragging');
    document.documentElement.classList.add('lever-grabbing');
    track.focus({ preventScroll: true, focusVisible: false });
  }
  root.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || g) return;
    onTake();
    const p = xToP(e.clientX);
    // pressed on the handle itself: hold it where you hold it (no jump)
    const handle = onHandle(e);
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, off: handle ? p - motion.pos : 0, pulling: false, button: e.target.closest('button') };
    if (handle){ take(e); motion.hold(p - g.off); e.preventDefault(); }
    else if (!g.button) e.preventDefault();   // no text selection or focus jump from the bare plate
  });
  root.addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    if (!g.pulling){
      const dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (Math.abs(dx) < PULL || Math.abs(dx) < Math.abs(dy)) return;
      take(e);
    }
    motion.hold(xToP(e.clientX) - g.off);
  });
  const end = (e) => {
    if (!g || e.pointerId !== g.id) return;
    const was = g; g = null;
    root.classList.remove('is-dragging');
    document.documentElement.classList.remove('lever-grabbing');
    if (was.pulling){ motion.release(); swallowUntil = performance.now() + 80; return; }
    // a tap: buttons answer their own click; the groove and the bare plate send the handle to the nearest notch
    if (e.type === 'pointerup' && !was.button){ track.focus({ preventScroll: true, focusVisible: false }); motion.send(Math.round(Math.min(Math.max(xToP(e.clientX), 0), 1) * n)); }
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  // a pull that began on a button is not also that button's click
  root.addEventListener('click', (e) => {
    if (performance.now() < swallowUntil){ e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
}
