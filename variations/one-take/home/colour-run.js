// The colour runs: a run lights one column's marks in their true colours one desk after the next, along the column
// (RUN.away: from the front of the column, where its mark is biggest, racing away up it). A run starts every half
// second or so, each in its own slot of uRuns, so four to six stream at once in different columns. The schedule
// is a pure function of the scene clock, so a still at a given time always shows the same moment; each run's column
// is picked from those in sight as it starts and kept to its end. colour-glsl.js lights the marks and washes the desks.
// In the district view every mark keeps its colours (uKeep follows the plates in), unless ?district-colour=off.
import * as THREE from 'three';
import { W, deskAnchor, phiOf, wrapS, markAtlas } from './world.js';
import { COLUMN_MARK } from './district-data.js';
import { RUN } from './colour-glsl.js';
import { CHROMA_MIN } from './marks.js';

// the columns that can carry a run: a logo on every desk (not the bare band where the floor turns into the wall, not
// the shelf columns that carry no tier), how far up the wall it stands, and how big its mark is (shaders.js: 0.36 m on
// a floor desk, 0.88 m on a shelf)
const COLS = [];
for (let c = 0; c < W.COLS; c++){
  const ph = Math.abs(phiOf(wrapS(c * W.SPS)));
  const wall = ph >= 0.58;
  if (ph < 0.3 || (wall && c % 2 === 0)) COLS.push({ c, ph, wall, size: wall ? 0.88 : 0.36 });
}

const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const startOf = (n) => RUN.first + n * RUN.gap + RUN.jitter * hash(n);
const S = RUN.slots;
// TEMPORARY, for the owner's decision: ?district-colour=off shows the plain district view (delete this line and the
// uKeep line in update() to drop the switch; replace this line with `const KEEP = true` or `false` to settle it)
const KEEP = new URLSearchParams(location.search).get('district-colour') !== 'off';

export function setupColourRun(shared){
  const slots = shared.uRuns.value, cols = shared.uRunCols.value;
  slots.forEach((s) => s.set(-1, -1, 0, 0));
  const keep = (k, r) => { cols[k >> 2].setComponent(k & 3, r ? r.c : -9); };
  const have = new Array(S).fill(null);   // the run each slot holds
  const v = new THREE.Vector3();
  // where a mark lands: its size on screen (CSS px), or 0 when it is out of the frame, behind the eye or on the copy
  function sizeAt(camera, w, h, avoid, c, r, twist, size){
    deskAnchor(c, r, 1.0, twist, v);
    const d = v.distanceTo(camera.position);
    v.project(camera);
    if (v.z > 1 || Math.abs(v.x) > 0.97 || Math.abs(v.y) > 0.97) return 0;
    const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
    if (avoid && x > avoid.left - 24 && x < avoid.right + 24 && y > avoid.top - 24 && y < avoid.bottom + 24) return 0;
    return size * h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / d;
  }
  // the columns in sight now: each with its nearest mark in sight (14 px or more) and the furthest row the run can
  // reach along it while its marks stay on screen, off the copy and 5 px or more (at least two rows on)
  function candidates(camera, w, h, avoid, twist, landing, plates){
    const out = [];
    const row0 = Math.max(-W.BEHIND, Math.ceil((W.Z0 - camera.position.z) / W.SPZ));
    for (const { c, ph, wall, size } of COLS){
      // a mark drawn in greys and ink has no colour to run
      if (markAtlas.chroma[COLUMN_MARK[c]] < CHROMA_MIN) continue;
      // at the landing the shelves high round the headline stay quiet; the low ones by the floor may run
      if (landing && ph > 1.15) continue;
      // while the district plates show (districts.js), each stands over its district's centre column: not there
      if (plates && c % W.DCOLS === 0) continue;
      let near = -1;
      for (let r = row0; r < row0 + 14; r++){
        if (c === 0 && r === 0) continue;
        if (sizeAt(camera, w, h, avoid, c, r, twist, size) >= 14){ near = r; break; }
      }
      if (near < 0) continue;
      let far = near;
      while (far < near + RUN.rows && sizeAt(camera, w, h, avoid, c, far + 1, twist, size) >= 5) far++;
      if (far - near >= 2) out.push({ c, near, far });
    }
    return out;
  }
  // run n's column: the columns in sight take turns in a shuffled order, a new shuffle each round, so the streams
  // spread over the room rather than sweeping across it; a column that ended one round never opens the next (all
  // judged on today's list, so the pick stays a function of the clock)
  function pick(list, n){
    const L = list.length;
    if (L < 3) return list[n % L];
    const order = (k) => list.map((_, i) => i).sort((a, b) => hash(k * 31 + a * 7.13) - hash(k * 31 + b * 7.13));
    const cyc = Math.floor(n / L), o = order(cyc);
    // the previous round's last few columns may still be running: move them out of this round's first places
    // (only those places ever move, so the previous round's tail is what it really was)
    const P = Math.min(S - 1, Math.floor(L / 3));
    const tail = order(cyc - 1).slice(L - P);
    for (let i = 0; i < P; i++){
      if (!tail.includes(o[i])) continue;
      for (let j = P; j < L - P; j++){
        if (!tail.includes(o[j])){ [o[i], o[j]] = [o[j], o[i]]; break; }
      }
    }
    return list[o[n % L]];
  }
  // the fan (fan.js): up to three runs held in the first slots until `until`, whatever the schedule says
  let fan = null;
  return {
    fan(runs, until){ fan = { runs, until }; for (let k = 0; k < runs.length; k++) have[k] = null; },
    update(camera, w, h, time, avoid, plates){
      shared.uKeep.value = KEEP ? plates : 0;
      let n = Math.floor((time - RUN.first) / RUN.gap);
      if (n >= 0 && time < startOf(n)) n--;
      let list = null;
      for (let k = 0; k < S; k++){
        // the latest run started in slot k
        const m = n - (((n - k) % S) + S) % S;
        if (fan && time < fan.until && k < fan.runs.length){
          const r = fan.runs[k];
          slots[k].set(r.c, r.t, r.near, r.far); keep(k, r); have[k] = null; list = list || [];
          continue;
        }
        if (m < 0){ slots[k].set(-1, -1, 0, 0); keep(k, null); have[k] = null; continue; }
        if (have[k] === m) continue;
        have[k] = m;
        list = list || candidates(camera, w, h, avoid, shared.uTwist.value, shared.uCone.value > 0.5, plates > 0.05);
        const r = list.length ? pick(list, m) : null;
        if (r) slots[k].set(r.c, startOf(m), r.near, r.far); else slots[k].set(-1, -1, 0, 0);
        keep(k, r);
      }
      if (fan && time >= fan.until){ fan = null; for (let k = 0; k < 3; k++) have[k] = null; }
      // the rows any run covers, so every desk outside them is ruled out in one test
      if (list){
        let lo = 1e9, hi = -1e9;
        for (const r of slots) if (r.y >= 0){ lo = Math.min(lo, r.z); hi = Math.max(hi, r.w); }
        shared.uRunRows.value.set(lo, hi);
      }
    },
  };
}
