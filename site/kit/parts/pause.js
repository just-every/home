// Pause (pause.css): slips of finished work ride each lane's belt from the tool's desk to its done tray. The switch
// stops every slip where it is; pressing it again carries on from exactly there. Runs only while the floor is on
// screen. Reduced motion: the slips step along without gliding.
// Markup: [data-pause] holding [data-pause-toggle] (with .pause-word), [data-pause-state] (aria-live) and .pause-lane
// rows, each with data-jobs="a|b|c", a .pause-track and a .pause-done b.

const SPEED = 44;          // px per second along a belt
const STEP_MS = 1400;      // reduced motion: one jump this often
const STEP_PX = 64;

export function setupPause(root){
  const btn = root.querySelector('[data-pause-toggle]');
  const word = btn.querySelector('.pause-word');
  const state = root.querySelector('[data-pause-state]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lanes = [...root.querySelectorAll('.pause-lane')].map((el, i) => ({
    track: el.querySelector('.pause-track'), done: el.querySelector('.pause-done b'),
    jobs: el.dataset.jobs.split('|'), next: i, rate: 0.82 + ((i * 7) % 5) * 0.08, slips: [], w: 0, belt: 0,
  }));
  let running = true, visible = false, raf = 0, last = 0, stepper = 0;

  function slip(lane, x){
    const el = document.createElement('span');
    el.className = 'pause-slip';
    el.textContent = lane.jobs[lane.next++ % lane.jobs.length];
    lane.track.append(el);
    const s = { el, x, w: el.offsetWidth };
    if (x === null) s.x = -s.w;
    place(s);
    lane.slips.push(s);
    return s;
  }
  const place = (s) => { s.el.style.transform = `translateX(${s.x.toFixed(1)}px)`; };
  const gapAfter = (lane) => 22 + ((lane.next * 37) % 4) * 18;

  // a full belt from the start: slips laid back from the tray end, so the floor is already at work
  function fill(lane){
    lane.slips.forEach((s) => s.el.remove());
    lane.slips = [];
    lane.w = lane.track.clientWidth;
    let x = lane.w - 30 - (lane.next % 3) * 26;
    while (true){
      const s = slip(lane, 0);
      x -= s.w;
      if (x < 0){ s.el.remove(); lane.slips.pop(); break; }
      s.x = x; place(s);
      x -= gapAfter(lane);
    }
    lane.slips.sort((a, b) => a.x - b.x);
  }

  function advance(lane, dx){
    lane.belt = (lane.belt + dx) % 14;
    lane.track.style.setProperty('--belt', `${lane.belt.toFixed(1)}px`);
    for (const s of lane.slips){
      s.x += dx; place(s);
      if (!s.gone && s.x + s.w > lane.w - 4){
        // it reaches the tray: counted, then gone
        s.gone = true;
        s.el.classList.add('is-in');
        lane.done.textContent = String(Number(lane.done.textContent) + 1);
        setTimeout(() => s.el.remove(), 320);
      }
    }
    lane.slips = lane.slips.filter((s) => !s.gone || s.el.isConnected);
    const first = lane.slips.find((s) => !s.gone);
    if (!first || first.x > gapAfter(lane)) slip(lane, null);
    lane.slips.sort((a, b) => a.x - b.x);
  }

  function frame(now){
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    lanes.forEach((l) => advance(l, SPEED * l.rate * dt));
    if (running && visible) raf = requestAnimationFrame(frame);
  }
  function go(){
    if (!running || !visible || document.hidden) return;
    if (reduced.matches){
      if (!stepper) stepper = setInterval(() => lanes.forEach((l) => advance(l, STEP_PX * l.rate)), STEP_MS);
    } else if (!raf){ last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  function halt(){
    cancelAnimationFrame(raf); raf = 0;
    clearInterval(stepper); stepper = 0;
  }

  btn.addEventListener('click', () => {
    running = !running;
    root.classList.toggle('is-paused', !running);
    word.textContent = running ? 'Pause' : 'Resume';
    const held = lanes.reduce((n, l) => n + l.slips.filter((s) => !s.gone && s.x > -s.w).length, 0);
    if (running){ state.textContent = 'Running. Every piece of work carries on from where it stopped.'; go(); }
    else { halt(); state.textContent = `Paused. ${held} pieces of work held where they stopped.`; }
  });

  const refill = () => lanes.forEach(fill);
  refill();
  document.fonts.ready.then(refill);
  let width = root.clientWidth;
  new ResizeObserver(() => { if (root.clientWidth !== width){ width = root.clientWidth; refill(); } }).observe(root);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) go(); else halt(); }).observe(root);
  document.addEventListener('visibilitychange', () => { if (document.hidden) halt(); else go(); });
}
