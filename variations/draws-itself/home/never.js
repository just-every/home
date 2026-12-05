// "It never stops drawing": the hall again, under its own section. As the section scrolls through, the eye rises
// high over the hall and travels out over it, and districts everywhere are redrawn one after another. The hall rises
// in a little ahead of the section, and goes out with it as far as the header.
import { AXES } from './camera.js';

const sec = document.getElementById('never');
const scrim = document.querySelector('.nav-scrim');
const ease = (x) => x * x * (3 - 2 * x);

export function neverView(t, w, h, clock, still){
  if (!sec) return { x: 0, y: 0, z: 0, lift: 0, shift: 0, on: false };
  const r = sec.getBoundingClientRect();
  const on = r.top < h && r.bottom > 0;
  if (!on) return { x: 0, y: 0, z: 0, lift: 0, shift: 0, on: false };
  clock.settle();
  clock.colourAll(still);
  const s = Math.min(Math.max((h - r.top) / (r.height + h), 0), 1);
  const rise = ease(Math.min(s * 1.6, 1));
  const travel = 14 + 46 * s;
  return {
    x: AXES.fwd.x * travel, z: AXES.fwd.z * travel,
    y: 13 * rise,
    lift: 0.1 * rise,
    // coming in, the hall rises ahead of its section, so it already fills the screen under the words as they arrive;
    // going out it rides up with the section, but its horizon stops at the header, so what shows above the close is
    // its middle distance, faded into the paper at the section's foot, not its nearest desks (px, down positive)
    shift: r.top > 0 ? r.top * 0.25 : Math.min(0, r.bottom - h),
    floor: r.bottom < h ? (scrim.getBoundingClientRect().bottom + 6) / h : 0,
    on: true,
  };
}
