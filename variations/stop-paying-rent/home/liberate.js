// "Take it back": the one control in the hero. Pressing it (or scrolling on from the landing) sends one wave out from
// your desk across the whole drum (glsl-common.js freeAge: it starts at walking pace and accelerates to the horizon).
// Pressing it again drains the world back to rented for a moment and sends the wave again.
// The switch over the risen hall ([data-hall]) shows the same change from above: Rented drains the hall back and
// holds it there, Yours sends the wave out again.
// A wave is always measured from your desk, but it starts where the camera can see it: when the camera is up the hall
// the wave is started in the past, so its front is at the nearest row in view at the moment it begins.
const A = 6, K = 1.25;          // the wave covers A m in its first moments and accelerates at K per second
const DRAIN = 0.5, GAP = 0.25;  // the replay: s to lock everything again, s held locked before the next wave
const DONE = 4.2;               // s after the wave leaves your desk it is past the horizon
const LEAD = 10, LAND = 0.35;   // the risen hall's copy lands once the front is LEAD m into the view, over LAND s
const NONE = -1000;             // no wave yet (glsl-common.js reads anything under -900 as every desk rented)

const front = (age) => A * (Math.exp(K * Math.max(age, 0)) - 1);   // metres from your desk the front has reached

export function setupLiberate({ shared, buttons, hall, status, getTime, frozen, origin }){
  const u = shared.uFree.value;
  let t0 = NONE, relock = -1, hold = false, landed = -1;
  const label = (on) => buttons.forEach((b) => {
    b.classList.toggle('is-again', on);
    const l = b.querySelector('[data-label]');
    if (l) l.textContent = on ? 'Take it back again' : 'Take it back';
  });
  // the hall switch shows which way the hall is going
  const show = (yours) => {
    document.documentElement.classList.toggle('is-freed', yours);
    hall.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.hall === 'yours') === yours)));
    if (status) status.textContent = yours ? 'Every desk is yours.' : 'Every desk is rented again.';
  };
  // origin(): metres from your desk to the nearest row the camera sees (0 on the landing)
  function wave(now){ hold = false; relock = -1; t0 = now - Math.log(1 + origin() / A) / K; u.set(t0, A, K, 0); }
  function go(){
    const now = getTime();
    if (t0 === NONE || hold) wave(now);
    else if (relock < 0) relock = now;
    show(true);
  }
  // back to rented, and held there until the visitor (or the hero's button) takes it back
  function rent(){
    if (t0 === NONE || hold) return;
    hold = true;
    if (relock < 0) relock = getTime();
    show(false);
  }
  buttons.forEach((b) => b.addEventListener('click', go));
  hall.forEach((b) => b.addEventListener('click', () => (b.dataset.hall === 'yours' ? go() : rent())));
  // stills open on the wave half way out, the moment the picture is about
  if (frozen){ t0 = 14 - 1.6; landed = 0; u.set(t0, A, K, 0); show(true); }

  return {
    go,
    started: () => t0 !== NONE,
    // for captures: put the wave `age` s past leaving your desk
    at(age){ hold = false; relock = -1; t0 = getTime() - age; landed = 0; u.set(t0, A, K, 0); show(true); },
    reset(){ t0 = NONE; relock = -1; hold = false; landed = -1; u.set(NONE, A, K, 0); show(false); label(false); },
    // how much of the risen hall's copy may show: none until the first wave's front is into the hall in view, then it
    // lands and stays (the switch lives in that copy, so later waves never take it away)
    copy(time){ return t0 === NONE ? 1 : landed < 0 ? 0 : Math.min((time - landed) / LAND, 1); },
    // how fast the lanes of work run: crawling while rented, a surge as the wave goes out
    laneRate(time){
      if (t0 === NONE || relock >= 0) return 0.12;
      const a = time - t0;
      return a < 0 ? 0.12 : 1 + 2.6 * Math.exp(-a / 2.2) * Math.min(a / 0.3, 1);
    },
    update(time){
      if (relock >= 0){
        const a = time - relock;
        u.w = Math.min(a / DRAIN, 1);
        if (!hold && a >= DRAIN + GAP) wave(time);
      }
      if (t0 !== NONE && landed < 0 && front(time - t0) >= origin() + LEAD) landed = time;
      if (t0 !== NONE && time - t0 > DONE * 0.45) label(true);
    },
  };
}
