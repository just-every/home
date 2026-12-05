// Sheets coming off the end of your lane and hopping into the tray your policy sets, one at a time (a flight is
// shorter than the gap between sheets, so no two are ever in the air together). Each lands on top of the sheets
// already in its tray (newer always above older), and the stack settles as older sheets go.
import * as THREE from 'three';
import { W } from './world.js';
import { TRAYS, ASK, TRAY_Z, TRAY } from './trays.js';
import { rampH, queueTop, hop, across, clamp01 } from './paper-path.js';

const O = W.OWN;
const MAXD = 28;
const PERIOD = 0.85, FLIGHT = 0.7, LIFE = 3.0, GO = 0.5;
const SCALE = 0.6;                          // a tray sheet: the waiting sheet's size x 0.6
const LAYER = 0.004;                        // one sheet's step up a stack
const CLEAR = 0.075;                        // the apex stands this far above the tray walls
function hash(i){ const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

export function buildDrops(scene, geo, mat){
  // which tray sheet i goes to: the policy's draw, unless a click sent it (-1: none this time)
  const trayFor = (i) => {
    for (let k = routed.length - 1; k >= 0; k--) if (i >= routed[k].i0 && i < routed[k].i0 + 3) return routed[k].tray;
    const h = hash(i);
    let acc = 0, ti = 0;
    for (; ti < TRAYS.length - 1; ti++){ acc += TRAYS[ti].weight; if (h < acc) break; }
    return ti === ASK ? -1 : ti;
  };
  const mesh = new THREE.InstancedMesh(geo, mat, MAXD);
  mesh.frustumCulled = false;
  mesh.name = 'drops';
  scene.add(mesh);
  const routed = [];                        // clicks on a tray: { tray, i0 }, the next three sheets go there
  const live = [];                          // this frame's sheets, oldest first
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3();
  const a0 = { x: 0, y: 0, z: 0 }, b0 = { x: 0, y: 0, z: 0 }, p = new THREE.Vector3();

  return {
    mesh,
    burst(i, time){ routed.push({ tray: i, i0: Math.ceil((time + 0.05) / PERIOD) }); if (routed.length > 8) routed.shift(); },
    // C, top: the desk centre and top height; tr: how far the trays have risen; back: how far the lane's queue
    // stands back; cards: the queue (paper-path.js); askBase: layers the waiting sheet takes at the bottom of the ask
    // tray (0 or 1); askHold: how settled the waiting sheet is in it
    // quiet: [from, to] scene times in which no sheet sets off, or null
    update(time, { C, top, tr, back, cards, quiet, askBase, askHold, still }){
      live.length = 0;
      if (tr > 0.05){
        const i1 = Math.floor(time / PERIOD);
        for (let i = i1 - 5; i <= i1; i++){
          const a = time - i * PERIOD;
          if (a < 0 || (still && a < 0.75)) continue;   // a still shows every drop at rest in its tray
          if (quiet && i * PERIOD >= quiet[0] && i * PERIOD < quiet[1]) continue;
          const ti = trayFor(i);
          // the waiting sheet holds the ask tray: the flow to it is that sheet (a click still drops on top)
          if (ti < 0) continue;
          live.push({ tray: ti, a, seed: hash(i + 0.5) });
        }
      }
      const floorTop = TRAY.floor * tr, rim = TRAY.rim * tr;
      const level = [0, 0, askBase, 0];
      const zStart = -1.0 - back + 0.2;      // on the near part of the sheet parked at the end of the lane
      const yStart = Math.max(queueTop(cards, zStart), rampH(zStart)) + 0.006;
      let n = 0;
      for (const d of live){
        if (n >= MAXD) break;
        const T = TRAYS[d.tray];
        const fade = 1 - clamp01((d.a - LIFE) / GO);
        // (sheets dropped on the waiting sheet go as it leaves the tray, so it never lifts through them)
        const k = SCALE * fade * tr * Math.min(d.a / 0.15, 1) * (d.tray === ASK ? askHold : 1);
        // its layer: on top of every sheet that came before it, counting each as it goes
        const lay = level[d.tray];
        level[d.tray] += fade > 0 ? 0.25 + 0.75 * fade : 0;
        if (k <= 0) continue;
        const sd = d.seed - 0.5;
        a0.x = W.LANE_X + sd * 0.1; a0.z = zStart; a0.y = yStart;
        b0.x = T.x * O + sd * 0.016; b0.z = TRAY_Z + sd * 0.016; b0.y = floorTop + 0.0025 + lay * LAYER;
        const f = clamp01(d.a / FLIGHT);
        hop(a0, b0, Math.max(rim, a0.y) + CLEAR, f, p);
        const air = 1 - across(f);
        e.set(air * 0.12 * sd, air * 0.5 * sd + (1 - air) * 0.04 * sd, 0);
        q.setFromEuler(e);
        s.set(k, 1, k);
        m.compose(p.set(C.x + p.x, top + p.y, C.z + p.z), q, s);
        mesh.setMatrixAt(n++, m);
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
