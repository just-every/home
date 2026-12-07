// Moving in (movein.css): an example move from an old tool to a new one, in the page's three stations.
// 1. Customers' tickets ride the lane to the old tool. 2. The new tool comes up beside it; records cross its import
// door. 3. A sheet on your desk asks for the switch: "Switch over" sends the lane to the new tool and the old one keeps
// running; "Not yet" keeps everything where it is. It starts when the floor first comes on screen, runs only while it
// is on screen, and can be shown again. Reduced motion: it opens at the sheet and the tickets step without gliding.
// Markup: [data-movein] holding .movein-step x3, .movein-floor (.movein-rails svg with g[data-route="old|new"],
// .movein-from, .movein-tool.is-old / .is-new each with .movein-state), .movein-desk (.qsheet with [data-answer]
// buttons and .qsheet-signed, .movein-desk-empty, [data-again]) and [data-movein-status] (aria-live).
// The move is an example: nothing here talks to a tool.

const SPEED = 70;            // px per second along the lane
const GAP = 46;              // px between tickets
const STEP_MS = 1300;        // reduced motion: one jump this often
const STEP_PX = 60;
const PHASE_MS = [2600, 4200];   // how long stations 1 and 2 are shown before the next

export function setupMoveIn(root){
  const floor = root.querySelector('.movein-floor');
  const svg = root.querySelector('.movein-rails');
  const steps = [...root.querySelectorAll('.movein-step')];
  const from = root.querySelector('.movein-from .movein-pile');
  const tools = { old: root.querySelector('.movein-tool.is-old'), new: root.querySelector('.movein-tool.is-new') };
  const sheet = root.querySelector('.qsheet');
  const desk = root.querySelector('.movein-desk');
  const empty = root.querySelector('.movein-desk-empty');
  const again = root.querySelector('[data-again]');
  const status = root.querySelector('[data-movein-status]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const states = {
    old: tools.old.querySelector('.movein-state'), new: tools.new.querySelector('.movein-state'),
  };
  const routes = {};
  for (const g of svg.querySelectorAll('g[data-route]')) routes[g.dataset.route] = { g, paths: [...g.querySelectorAll('path')], len: 0 };

  let phase = 0, route = 'old', slips = [], visible = false, started = false, raf = 0, last = 0, stepper = 0, timer = 0;

  // the lane: from the pile of tickets to the junction, then a curve to each tool's tile
  function draw(){
    const box = floor.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${box.width.toFixed(1)} ${box.height.toFixed(1)}`);
    const p = from.getBoundingClientRect();
    const sx = p.right - box.left + 6, sy = p.top + p.height / 2 - box.top + 4;
    for (const [name, r] of Object.entries(routes)){
      const k = tools[name].querySelector('.app-key').getBoundingClientRect();
      const ex = k.left - box.left - 8, ey = k.top + k.height / 2 - box.top;
      const jx = sx + (ex - sx) * 0.38, mid = jx + (ex - jx) * 0.5;
      const d = `M${sx.toFixed(1)} ${sy.toFixed(1)} H${jx.toFixed(1)} C${mid.toFixed(1)} ${sy.toFixed(1)} ${mid.toFixed(1)} ${ey.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
      r.paths.forEach((path) => path.setAttribute('d', d));
      r.len = r.paths[0].getTotalLength();
    }
    slips.forEach(place);
  }

  function place(s){
    const r = routes[s.route];
    const at = r.paths[0].getPointAtLength(Math.min(s.d, r.len));
    s.el.style.transform = `translate(${(at.x - s.w / 2).toFixed(1)}px, ${(at.y - s.h / 2).toFixed(1)}px)`;
  }
  function spawn(d = 0){
    const el = document.createElement('span');
    el.className = 'movein-slip';
    el.textContent = 'Ticket';
    floor.append(el);
    const s = { el, route, d, w: el.offsetWidth, h: el.offsetHeight };
    place(s);
    slips.push(s);
  }
  function advance(dx){
    for (const s of slips){
      s.d += dx;
      if (!s.gone && s.d >= routes[s.route].len){
        s.gone = true;
        s.el.classList.add('is-in');
        const t = tools[s.route];
        t.classList.remove('is-hit'); void t.offsetWidth; t.classList.add('is-hit');
        setTimeout(() => s.el.remove(), 260);
      }
      place(s);
    }
    slips = slips.filter((s) => !s.gone || s.el.isConnected);
    const newest = slips.filter((s) => !s.gone).reduce((m, s) => Math.min(m, s.d), Infinity);
    if (newest > GAP + 30) spawn();
  }
  // a full lane from the start, so the old tool is already at work
  function fill(){
    slips.forEach((s) => s.el.remove()); slips = [];
    const len = routes[route].len;
    for (let d = len - 20; d > 0; d -= GAP + 34) spawn(d);
  }

  function frame(now){
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    advance(SPEED * dt);
    if (visible) raf = requestAnimationFrame(frame);
  }
  function go(){
    if (!visible || document.hidden) return;
    if (reduced.matches){ if (!stepper) stepper = setInterval(() => advance(STEP_PX), STEP_MS); }
    else if (!raf){ last = performance.now(); raf = requestAnimationFrame(frame); }
    if (phase === 1 || phase === 2) schedule();
  }
  function halt(){
    cancelAnimationFrame(raf); raf = 0;
    clearInterval(stepper); stepper = 0;
    clearTimeout(timer); timer = 0;
  }
  function schedule(){
    clearTimeout(timer);
    timer = setTimeout(() => { timer = 0; setPhase(phase + 1); }, PHASE_MS[phase - 1]);
  }

  function mark(n){
    steps.forEach((li, i) => { li.classList.toggle('is-now', i + 1 === n); li.classList.toggle('is-done', i + 1 < n); });
  }
  function setPhase(n){
    phase = n;
    if (n === 1){
      floor.classList.remove('is-up', 'is-importing');
      routes.new.g.classList.add('is-gone'); routes.old.g.classList.remove('is-off');
      states.old.textContent = 'Running'; states.new.textContent = 'Not here yet';
      mark(1);
      if (visible) schedule();
    } else if (n === 2){
      floor.classList.add('is-up', 'is-importing');
      routes.new.g.classList.remove('is-gone'); routes.new.g.classList.add('is-off');
      states.new.textContent = 'Coming up beside it';
      mark(2);
      if (visible) schedule();
    } else if (n === 3){
      floor.classList.add('is-up'); floor.classList.remove('is-importing');
      routes.new.g.classList.remove('is-gone'); routes.new.g.classList.add('is-off');
      states.new.textContent = 'Running beside it, with your records';
      mark(3);
      empty.hidden = true;
      sheet.hidden = false;
      sheet.classList.add('is-arriving'); void sheet.offsetWidth; sheet.classList.remove('is-arriving');
      status.textContent = 'HappyToHelp is running beside Zendesk. The switch waits for your yes.';
    }
  }

  function answer(btn){
    if (phase !== 3 || sheet.classList.contains('is-signed')) return;
    const said = btn.textContent.trim();
    const sw = btn.dataset.answer === 'switch';
    btn.classList.add('is-chosen');
    sheet.classList.add('is-signed');
    sheet.querySelector('.qsheet-signed').textContent = `Answered by you: ${said}`;
    steps[2].classList.remove('is-now'); steps[2].classList.add('is-done');
    if (sw){
      route = 'new';
      routes.old.g.classList.add('is-off'); routes.new.g.classList.remove('is-off');
      states.old.textContent = 'Still running, until you retire it';
      states.new.textContent = 'Taking new tickets';
      status.textContent = 'Switched over: new tickets reach HappyToHelp. Zendesk keeps running until you retire it.';
    } else {
      states.new.textContent = 'Running beside it, for you to check';
      status.textContent = 'Not yet: customers stay on Zendesk while you check HappyToHelp.';
    }
    again.hidden = false;
    again.focus({ preventScroll: true });
  }

  function restart(){
    route = 'old';
    sheet.hidden = true;
    sheet.classList.remove('is-signed');
    sheet.querySelectorAll('.is-chosen').forEach((b) => b.classList.remove('is-chosen'));
    sheet.querySelector('.qsheet-signed').textContent = '';
    empty.hidden = false;
    again.hidden = true;
    fill();
    if (reduced.matches){
      // back to the state it opens in: station 1's labels and rails, then straight to the sheet (no timed phases)
      setPhase(1);
      clearTimeout(timer); timer = 0;
      setPhase(3);
      sheet.querySelector('[data-answer]').focus({ preventScroll: true });
    } else {
      setPhase(1);
      status.textContent = 'The move starts again.';
      desk.focus({ preventScroll: true });   // the button that was pressed is gone; the desk holds the place
    }
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.matches('[data-answer]')) answer(b);
    else if (b.matches('[data-again]')) restart();
  });

  sheet.hidden = true;
  again.hidden = true;
  draw();
  fill();
  setPhase(1);
  document.fonts.ready.then(draw);
  let width = floor.clientWidth, height = floor.clientHeight;
  new ResizeObserver(() => {
    if (floor.clientWidth === width && floor.clientHeight === height) return;
    width = floor.clientWidth; height = floor.clientHeight; draw();
  }).observe(floor);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !started){ started = true; if (reduced.matches) setPhase(3); }
    if (visible) go(); else halt();
  }, { threshold: 0.35 }).observe(floor);
  document.addEventListener('visibilitychange', () => { if (document.hidden) halt(); else go(); });
}
