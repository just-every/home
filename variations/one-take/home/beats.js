// The words beside the flight: each beat shows while the flight is inside its stretch of the timeline. A beat comes
// in (and goes) on a short CSS transition, never on the scroll itself, so it always lands within 400 ms. The paper
// behind the beat on screen is cleared a little so the words read over the world (inkfrag.js clearMask).
// "You said yes once." and the Approve and Reject buttons come in together, as the sheet settles on your desk (the
// camera is still easing over it), so no stretch of scroll shows the landed sheet without them
export const YES = [0.846, 0.94];
const RANGES = [
  [-1, 0.035],        // hero
  [0.085, 0.215],     // Support found the bug.
  [0.418, 0.5],       // Every department is already at work. (the held breath over the vault)
  [0.585, 0.675],     // Billing sent the refund.
  [0.695, 0.795],     // The books balanced. Nobody asked.
  YES,                // You said yes once. (on and off with the Approve and Reject buttons)
  [0.95, 2],          // Take your seat.
];

export function setupBeats({ shared, canvas }){
  const beats = [...document.querySelectorAll('[data-beat]')];
  const boxes = beats.map((el) => el.querySelector('.clear-box') || el);
  let cur = -2, since = 0, rect = null;
  return {
    // returns the box of the words on screen, in the stage's own px (labels keep clear of it), or null
    update(p, w, h, hide){
      let on = -1;
      if (!hide) RANGES.forEach(([a, b], i) => { if (p >= a && p < b) on = i; });
      if (on !== cur){
        cur = on; since = performance.now();
        beats.forEach((el, i) => el.classList.toggle('on', i === on));
      }
      // clear the world behind the beat that is up
      if (on < 0){ shared.uClearAmt.value += (0 - shared.uClearAmt.value) * 0.2; return null; }
      const box = boxes[on];
      // measured again while the beat slides in (it starts 12 px low), and whenever the size changes
      if (box._kw !== w || box._kh !== h || box._kb !== on || performance.now() - since < 450){
        box._kw = w; box._kh = h; box._kb = on;
        const r = box.getBoundingClientRect(), cr = canvas.getBoundingClientRect();
        box._s = { left: r.left - cr.left, right: r.right - cr.left, top: r.top - cr.top, bottom: r.bottom - cr.top, cw: cr.width };
      }
      rect = box._s;
      const k = shared.uRes.value.x / rect.cw, H = shared.uRes.value.y / k;
      const narrow = w < 760, pad = narrow ? 16 : 0;
      shared.uClearRect.value.set((rect.left - pad) * k, (H - rect.bottom - pad) * k, (rect.right + pad) * k, (H - rect.top + pad) * k);
      const amt = box.dataset.clear ? parseFloat(box.dataset.clear) : 0.8;
      shared.uClearAmt.value += ((narrow ? Math.max(amt, 0.92) : amt) - shared.uClearAmt.value) * 0.25;
      shared.uClearLift.value = box.dataset.lift ? parseFloat(box.dataset.lift) : 0.55;
      return rect;
    },
  };
}
