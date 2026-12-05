// The lever's weight. The handle is a mass on a spring: while you hold it the spring pulls it after your hand through
// a detent at every notch (it sticks a little at each one and hops between them); let go and it settles into the
// nearest notch, carried on by a flick. The two ends are hard stops: the handle hits them, rebounds a touch, and the
// stick whips past and wobbles. The stick's lean is its own looser spring, driven by the handle's speed.
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DETENT = 0.72;                       // 0 = smooth groove, 1 = the handle stops dead at every notch
const HOLD = { k: 560, z: 0.82 };          // following your hand: quick, slightly soft
const SETTLE = { k: 240, z: 0.7 };         // dropping into a notch: one small overshoot
const TRAVEL_MAX = 2.8;                    // fastest a sent handle travels (groove widths a second), so it passes every notch
const LEAN = { k: 260, z: 0.32, perSpeed: 9, max: 26 };
const STOP_REBOUND = 0.24;

// the groove with a detent at each of n notches (0..1 in, 0..1 out)
function detent(r, n){
  const k = Math.round(r * n), f = r * n - k;
  return (k + f - (DETENT * Math.sin(2 * Math.PI * f)) / (2 * Math.PI)) / n;
}

// n: notches; onMove(pos, lean): every frame it moves; onStop(force 0..1, end 0|1): it hit an end
export function makeMotion({ n, onMove, onStop }){
  let pos = 0, vel = 0, lean = 0, leanVel = 0;
  let mode = 'rest', hand = 0, target = 0, cap = Infinity, raf = 0, last = 0, lastStop = 0;

  function spring(x, v, to, { k, z }, dt){
    const a = -k * (x - to) - 2 * z * Math.sqrt(k) * v;
    return v + a * dt;
  }
  function step(dt){
    const to = mode === 'hold' ? detent(Math.min(Math.max(hand, 0), 1), n) : target;
    vel = spring(pos, vel, to, mode === 'hold' ? HOLD : SETTLE, dt);
    if (Math.abs(vel) > cap) vel = Math.sign(vel) * cap;
    pos += vel * dt;
    // the end stops: pinned, a small rebound, the stick whips past
    for (const end of [0, 1]){
      if ((end === 0 && pos < 0) || (end === 1 && pos > 1)){
        const hit = Math.abs(vel);
        pos = end;
        if ((end === 1) === (vel > 0)) vel = -vel * STOP_REBOUND;
        const now = performance.now();
        if (hit > 0.35 && now - lastStop > 260){ lastStop = now; leanVel += Math.sign(end - 0.5) * hit * 130; onStop(Math.min(hit / 4, 1), end); }
      }
    }
    // pulling on past an end strains the stick toward it
    const strain = mode === 'hold' ? Math.max(Math.min(hand - 1, 0.25), 0) * 40 - Math.max(Math.min(-hand, 0.25), 0) * 40 : 0;
    const leanTo = Math.max(-LEAN.max, Math.min(LEAN.max, vel * LEAN.perSpeed + strain));
    leanVel = spring(lean, leanVel, leanTo, LEAN, dt);
    lean += leanVel * dt;
  }
  function frame(now){
    raf = 0;
    let dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    while (dt > 1e-6){ const h = Math.min(dt, 1 / 240); step(h); dt -= h; }
    onMove(pos, lean);
    const still = Math.abs(pos - target) < 2e-4 && Math.abs(vel) < 2e-3 && Math.abs(lean) < 0.05 && Math.abs(leanVel) < 0.5;
    if (mode === 'hold' || !still) raf = requestAnimationFrame(frame);
    else { pos = target; vel = 0; lean = 0; leanVel = 0; mode = 'rest'; onMove(pos, lean); }
  }
  function wake(){ if (!raf){ last = performance.now(); raf = requestAnimationFrame(frame); } }

  return {
    get pos(){ return pos; },
    get target(){ return mode === 'hold' ? hand : target; },
    get holding(){ return mode === 'hold'; },
    // your hand is on it, at groove position p (may run past the ends)
    hold(p){ mode = 'hold'; hand = p; cap = Infinity; wake(); },
    // let go: the flick carries it on to the notch it would coast to
    release(){
      const coast = pos + vel * 0.09;
      target = Math.min(Math.max(Math.round(coast * n), 0), n) / n;
      mode = 'settle'; cap = Infinity; wake();
    },
    // send it to notch i (a department, an end, the keyboard): it travels through every notch on the way
    send(i){
      target = Math.min(Math.max(i, 0), n) / n;
      if (REDUCED){ pos = target; vel = 0; lean = 0; mode = 'rest'; onMove(pos, lean); return; }
      mode = 'settle'; cap = TRAVEL_MAX; wake();
    },
    // straight to notch i, no travel (captures)
    jump(i){ target = pos = Math.min(Math.max(i, 0), n) / n; vel = 0; mode = 'rest'; onMove(pos, lean); },
    // a nudge to the stick alone (arrival dare)
    kick(v){ leanVel += v; wake(); },
  };
}
