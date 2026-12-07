// Policy floor (policy.css): one slip of work per lane rides its belt from the tool's desk. Alone and Review slips
// reach their trays and are counted; a Blocked slip stops at the wall, is refused and counted; the Approval slip
// waits at the vermilion line until the sheet beside it (the kit's question desk) is answered: Approve sends it on
// to its tray, Send it back returns it to the desk. Runs only while on screen; reduced motion shows each lane's
// outcome without the ride. The sheet is an example: nothing here talks to a tool.
// Markup: [data-policy] holding .policy-lane[data-level=alone|review|approval|blocked] (each with .policy-track,
// .policy-slip and .policy-end b; approval with .policy-gate, blocked with .policy-wall) and a [data-qdesk] whose
// [data-answer] buttons carry data-choice="approve" or "back".

const SPEED = 62;          // px a second along a belt
const PAD = 6;             // a slip's gap from either end of its belt
const REST_MS = 1100;      // a counted slip is away this long before the next one sets off

export function setupPolicy(root){
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lanes = [...root.querySelectorAll('.policy-lane')].map((el, i) => ({
    el, level: el.dataset.level, track: el.querySelector('.policy-track'), slip: el.querySelector('.policy-slip'),
    count: el.querySelector('.policy-end b'), rate: 0.8 + i * 0.12, x: PAD, target: 0, phase: 'ride', belt: 0, timer: 0,
  }));
  const approval = lanes.find((l) => l.level === 'approval');
  let visible = false, raf = 0, last = 0;

  const width = (l) => l.track.clientWidth - 2;
  const slipW = (l) => l.slip.offsetWidth;
  const stopAt = (l, sel) => l.track.querySelector(sel).offsetLeft - slipW(l) - 4;
  // where each kind of slip is heading
  function aim(l){
    if (l.level === 'blocked') return stopAt(l, '.policy-wall');
    if (l.level === 'approval' && l.phase === 'wait') return stopAt(l, '.policy-gate');
    if (l.level === 'approval' && l.phase === 'back') return PAD;
    return width(l) - slipW(l) - PAD;
  }
  const place = (l) => { l.slip.style.transform = `translateX(${Math.max(PAD, l.x).toFixed(1)}px)`; };
  const bump = (l) => {
    l.count.textContent = String(Number(l.count.textContent) + 1);
    l.count.classList.remove('is-bumped'); void l.count.offsetWidth; l.count.classList.add('is-bumped');
  };

  // a lane's slip sets off again from its desk
  function restart(l){
    l.x = PAD; l.phase = 'ride';
    l.slip.classList.remove('is-gone', 'is-refused');
    place(l);
  }
  // the slip has reached where it was going
  function arrive(l){
    if (l.level === 'approval'){
      if (l.phase === 'go'){ l.phase = 'done'; bump(l); }
      else if (l.phase === 'back'){ l.phase = 'returned'; l.slip.classList.add('is-gone'); }
      return;
    }
    l.phase = 'rest';
    if (l.level === 'blocked') l.slip.classList.add('is-refused');
    bump(l);
    l.timer = setTimeout(() => {
      l.slip.classList.add('is-gone');
      l.timer = setTimeout(() => { restart(l); go(); }, 380);
    }, l.level === 'blocked' ? 900 : REST_MS - 380);
  }

  const moving = (l) => l.phase === 'ride' || l.phase === 'go' || l.phase === 'back';
  function step(dt){
    for (const l of lanes){
      if (!moving(l)) continue;
      const to = aim(l), dir = Math.sign(to - l.x);
      if (dir === 0){ arrive(l); continue; }
      const dx = SPEED * l.rate * dt * dir;
      l.x = Math.abs(to - l.x) <= Math.abs(dx) ? to : l.x + dx;
      l.belt = (l.belt + dx) % 10;
      l.track.style.setProperty('--belt', `${l.belt.toFixed(1)}px`);
      place(l);
      if (l.x === to) arrive(l);
    }
  }
  function frame(now){
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    step(dt);
    if (visible && lanes.some(moving)) raf = requestAnimationFrame(frame);
  }
  function go(){
    if (!visible || document.hidden || raf) return;
    if (reduced.matches){ settle(); return; }
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  const halt = () => { cancelAnimationFrame(raf); raf = 0; };

  // reduced motion: every moving slip is shown where it ends up
  function settle(){
    for (const l of lanes){
      if (!moving(l)) continue;
      l.x = aim(l); place(l); arrive(l);
      clearTimeout(l.timer);
    }
  }

  // the approval slip starts waiting at the line: it was saved, and stopped
  approval.phase = 'wait';
  function layout(){
    for (const l of lanes){ if (!moving(l) || l.phase === 'wait') { l.x = l.phase === 'returned' ? PAD : aim(l); place(l); } }
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.matches('[data-answer]') && approval.phase === 'wait'){
      approval.phase = b.dataset.choice === 'approve' ? 'go' : 'back';
      approval.el.classList.toggle('is-open', approval.phase === 'go');
      if (reduced.matches) settle(); else go();
    } else if (b.matches('[data-again]')){
      approval.el.classList.remove('is-open');
      approval.slip.classList.remove('is-gone');
      approval.phase = 'wait';
      approval.x = aim(approval); place(approval);
    }
  });

  const refit = () => { layout(); lanes.forEach((l) => { if (moving(l)) { l.x = Math.min(l.x, Math.max(PAD, aim(l))); place(l); } }); };
  layout();
  lanes.forEach((l) => { if (l.phase === 'ride') { l.x = PAD; place(l); } });
  document.fonts.ready.then(refit);
  let w = root.clientWidth;
  new ResizeObserver(() => { if (root.clientWidth !== w){ w = root.clientWidth; refit(); } }).observe(root);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) go(); else halt(); }).observe(root);
  document.addEventListener('visibilitychange', () => { if (document.hidden) halt(); else go(); });
}
