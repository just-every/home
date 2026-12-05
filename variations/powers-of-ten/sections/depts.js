// "Every department, already at work." The nine departments as one floor plan (depts-plan.js): paper rides the
// conveyors from room to room, taking each department's tick as it leaves the desks; now and then a sheet in one
// room needs a person, takes the vermilion tab and lifts away to your desk. The motion runs only while the plan is
// on screen; the still shows it stopped, one call held.
import { DISTRICTS, TOOL_NAMES } from '../home/district-data.js';
import { STILL } from './util.js';
import { drawPlan } from './depts-plan.js';

const floor = document.querySelector('.depts-floor');
const svg = floor.querySelector('.depts-plan');
const SPEED = 34;                 // plan units a second
const CALL = 1.7, EVERY = 1.9;    // a call's flight, and how often one starts

// the plan for screen readers: each department and its tools
const list = floor.querySelector('.depts-list');
list.innerHTML = DISTRICTS.map((d) => `<li>${d.name}: ${d.tools.map((t) => TOOL_NAMES[t]).join(', ')}</li>`).join('');

const narrow = matchMedia('(max-width: 760px)');
let plan = null, RW = 0;
function build(){
  const cols = narrow.matches ? 1 : 3;
  RW = cols === 1 ? 360 : 430;
  plan = drawPlan(svg, DISTRICTS, { cols, RW, RH: cols === 1 ? 228 : 240 });
  place(0);
}

const ease = (x) => 1 - Math.pow(1 - x, 3);
function place(t){
  plan.belts.forEach((b) => {
    const L = b.xb - b.xa;
    b.sheets.forEach((s) => {
      const x = b.xa + ((s.off * L + t * SPEED) % L);
      s.g.setAttribute('transform', `translate(${x.toFixed(1)} ${b.y})`);
      // done once it has passed this room's desks (past the middle of the room)
      const f = (x % RW) / RW;
      s.tick.setAttribute('opacity', f > 0.52 ? 1 : 0);
      // it rises out of the first chute and sinks into the last
      const edge = Math.min(x - b.xa, b.xb - x);
      s.g.setAttribute('opacity', Math.min(1, edge / 14).toFixed(2));
    });
  });
  // the calls: one room at a time, in turn
  const k = Math.floor(t / EVERY), a = (t - k * EVERY) / CALL;
  plan.callers.forEach((c, i) => {
    const on = !STILL && i === (k * 4 + 2) % plan.callers.length && a < 1;
    if (!on && !(STILL && i === 4)){ c.g.setAttribute('opacity', 0); return; }
    const e = STILL ? 0.62 : ease(Math.min(a / 0.75, 1));
    const lift = 8 + 110 * e, op = STILL ? 1 : Math.min(a / 0.12, 1) * (1 - Math.max(0, (a - 0.75) / 0.25));
    c.g.setAttribute('transform', `translate(${c.x} ${(c.y - lift).toFixed(1)}) rotate(${(-7 * e).toFixed(1)}) scale(${(1 + 0.25 * e).toFixed(3)})`);
    c.g.setAttribute('opacity', op.toFixed(3));
  });
}

build();
narrow.addEventListener('change', build);

if (!STILL){
  let raf = 0, t0 = 0, t = 0;
  const loop = (now) => {
    if (!t0) t0 = now - t * 1000;
    t = (now - t0) / 1000;
    place(t);
    raf = requestAnimationFrame(loop);
  };
  new IntersectionObserver((es) => {
    const on = es[es.length - 1].isIntersecting && !document.hidden;
    if (on && !raf){ t0 = 0; raf = requestAnimationFrame(loop); }
    else if (!on && raf){ cancelAnimationFrame(raf); raf = 0; }
  }, { rootMargin: '60px' }).observe(floor);
}
