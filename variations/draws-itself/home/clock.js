// The build clock: one texel per desk (and a few for the horizon, the fans and the chips' frames) holding
//   r  build progress 0..1 (desk-shape.js PHASE says what is drawn when)
//   g  colour 0..1 (the pastel pour and the mark's own colours)
//   b  wet ink: the pen is near (bolder lines), decays
// The opening is scheduled from the first district outward; the pen (the cursor) and the chips override it.
import * as THREE from 'three';
import { STATE_W } from './stroke-glsl.js';

export const OPEN = { horizon: [0.25, 0.95], fans: [0.75, 1.9], first: 1.0, firstDur: 0.85, wave: 6.3, colourNear: 26 };

export function makeClock(hall, origin){
  const N = hall.desks.length;
  const G = { horizon: N, fanR: N + 1, fanL: N + 2, frames: [N + 3, N + 4, N + 5] };
  const total = N + 6;
  const rows = Math.ceil(total / STATE_W);
  const data = new Float32Array(STATE_W * rows * 4);
  const tex = new THREE.DataTexture(data, STATE_W, rows, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;

  // schedule: the first district, then a front that runs out from it to the horizon. Depth is measured in log
  // distance (so the front moves down the screen at an even pace) and across in the angle from the first district.
  const start = new Float32Array(N), rate = new Float32Array(N), colourTo = new Float32Array(N);
  const o = hall.districts[origin];
  const dO = Math.hypot(o.cx, o.cz), aO = Math.atan2(o.cx, o.cz);
  let dMax = 1;
  for (const d of hall.districts) dMax = Math.max(dMax, Math.hypot(d.cx, d.cz));
  const hash = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
  hall.districts.forEach((d, di) => {
    const dist = Math.hypot(d.cx, d.cz);
    const depth = Math.max(Math.log(dist / dO) / Math.log(dMax / dO), 0);
    const across = Math.abs(Math.atan2(d.cx, d.cz) - aO) / 0.8;
    const near = dist < dO ? (dO - dist) / dO : 0;
    const t0 = di === origin ? OPEN.first : OPEN.first + 0.3 + OPEN.wave * Math.pow(depth, 0.9) + 0.7 * across + 0.6 * near + 0.2 * hash(di);
    d.desks.forEach((k, n) => {
      const desk = hall.desks[k];
      start[k] = t0 + (di === origin ? n * 0.012 : 0.1 * hash(k));
      rate[k] = 1 / (di === origin ? OPEN.firstDur - 0.18 : 0.5 + 0.35 * Math.max(0, 1 - desk.dist / 120));
      colourTo[k] = desk.dist < OPEN.colourNear || di === origin ? 1 : 0;
    });
  });

  const P = new Float32Array(N), C = new Float32Array(N), Wt = new Float32Array(N), cTarget = colourTo.slice();
  const start0 = start.slice(), rate0 = rate.slice();
  const frames = [0, 0, 0];
  const pen = { x: 0, z: 0, on: 0, r: 4, press: 0 };

  function set(i, p, c, w){ data[i * 4] = p; data[i * 4 + 1] = c; data[i * 4 + 2] = w; }

  // redraw a district at once (a chip): from bare paper, fast, then full colour
  function redraw(di, now, slotIndex){
    hall.districts[di].desks.forEach((k, n) => {
      P[k] = 0; C[k] = 0; start[k] = now + n * 0.03; rate[k] = 1 / 0.62; cTarget[k] = 1; Wt[k] = 1;
    });
    // negative: running since |now|; a chip's frame replaces any other chip's
    if (slotIndex !== undefined) frames.forEach((f, k) => { frames[k] = k === slotIndex ? -now : 0; });
  }

  // a still frame's chip: the district finished and in colour
  function complete(di){
    for (const k of hall.districts[di].desks){ P[k] = 1; C[k] = 1; cTarget[k] = 1; set(k, 1, 1, 0); }
    tex.needsUpdate = true;
  }

  // the never-stops view needs the hall drawn: a visitor who scrolls there early finds it finished
  let settled = false;
  function settle(){ if (!settled){ settled = true; finish(); } }
  // the never-stops view shows the whole company in colour: every desk takes its colour (a still frame, at once)
  let coloured = false;
  function colourAll(instant){
    if (coloured) return;
    coloured = true; cTarget.fill(1);
    if (!instant) return;
    for (let k = 0; k < N; k++){ C[k] = 1; set(k, P[k], 1, Wt[k]); }
    tex.needsUpdate = true;
  }

  function update(t, dt){
    if (t > 10) settled = true;
    // the opening's global lines
    const ph = (a) => Math.min(Math.max((t - a[0]) / (a[1] - a[0]), 0), 1);
    set(G.horizon, ph(OPEN.horizon), 0, 0);
    set(G.fanR, ph(OPEN.fans), 0, 0);
    set(G.fanL, ph([OPEN.fans[0] + 0.15, OPEN.fans[1] + 0.15]), 0, 0);
    frames.forEach((f, k) => set(G.frames[k], f < 0 ? Math.min((t + f) / 0.9, 1) : 0, 0, 0));
    const R = pen.r, R2 = R * R;
    for (let k = 0; k < N; k++){
      const d = hall.desks[k];
      let near = 0;
      if (pen.on > 0){
        const dx = d.x - pen.x, dz = d.z - pen.z, q = dx * dx + dz * dz;
        if (q < R2) near = (1 - Math.sqrt(q) / R) * pen.on;
      }
      let p = P[k];
      if (p < 1){
        // the pen starts a desk that has not begun, and draws every desk under it four times as fast
        if (near > 0 && t < start[k]) start[k] = t;
        if (t >= start[k]) p = Math.min(1, p + dt * rate[k] * (1 + 4 * near));
        P[k] = p;
      }
      if (near > 0.15) cTarget[k] = 1;
      let c = C[k];
      if (p >= 0.88 && c < cTarget[k]) c = Math.min(cTarget[k], c + dt * (0.9 + 2.5 * near + (cTarget[k] - colourTo[k]) * 0.6));
      C[k] = c;
      Wt[k] = Math.max(near, Wt[k] - dt * 0.9);
      set(k, p, c, Wt[k]);
    }
    tex.needsUpdate = true;
  }

  // back to bare paper and the opening's schedule
  function reset(){
    settled = false; coloured = false;
    P.fill(0); C.fill(0); Wt.fill(0); start.set(start0); rate.set(rate0); cTarget.set(colourTo); frames.fill(0);
  }

  // a still frame: everything drawn as at the end of the opening
  function finish(){
    for (let k = 0; k < N; k++){ P[k] = 1; C[k] = colourTo[k]; Wt[k] = 0; set(k, 1, C[k], 0); }
    for (const s of [G.horizon, G.fanR, G.fanL]) set(s, 1, 0, 0);
    tex.needsUpdate = true;
  }

  return {
    texture: tex, slots: G, pen, redraw, complete, update, finish, reset, settle, colourAll,
    progressOf: (k) => P[k],
  };
}
