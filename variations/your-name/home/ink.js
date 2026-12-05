// The typed name in the world. Every character inks one district, in an order that spreads from the floor in front
// of you up the walls and over the vault; a deleted character sends the last one back to pencil. A district's ink
// starts at the front row at once and races away down the hall. Writes uInkR and uPencil (glsl-common.js).
import { districtOf } from './world.js';

export const ORDER = [0, 8, 1, 7, 2, 6, 3, 5, 4];
const FULL = 1e4;
const TEASE = [0, 8, 1, 7, 2];   // the districts in view from the landing
const AWAY = 900;            // metres: past this the hall has faded to paper, so the district counts as inked through
const ease = (x) => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3);

export function setupInk(shared){
  const R = shared.uInkR.value;
  const st = R.map(() => ({ on: false, t0: -1e3, from: 0 }));
  let n = 0;
  const api = {
    count: () => n,
    on: (d) => st[d].on,
    since: (d) => st[d].t0,
    inkedCol: (c) => st[districtOf(c)].on,
    // ink the first k districts of ORDER (and only those); instant: no sweep (stills, a shared link)
    set(k, time, instant = false){
      k = Math.max(0, Math.min(k, ORDER.length));
      ORDER.forEach((d, i) => {
        const want = i < k, s = st[d];
        if (want === s.on && !instant) return;
        s.on = want; s.t0 = instant ? -1e3 : time; s.from = R[d];
        if (instant) R[d] = want ? FULL : 0;
      });
      n = k;
    },
    update(time){
      let all = true;
      st.forEach((s, d) => {
        const a = time - s.t0;
        if (s.on){
          // the front row inks at once, then the ink accelerates away down the hall
          const r = Math.max(s.from, 0) >= FULL ? FULL : Math.max(s.from, 0) + 14 + 190 * a + 260 * a * a;
          R[d] = r > AWAY ? FULL : r;
        } else {
          const r0 = Math.min(s.from, AWAY);
          R[d] = Math.max(0, r0 - (260 * a + 900 * a * a));
        }
        if (R[d] < FULL) all = false;
      });
      shared.uPencil.value = all ? 0 : 1;
    },
    // before anything is typed, one district after another floods with colour down the hall and drains back to
    // pencil: what a letter will do. The first starts at once, so it is seen in the first two seconds.
    tease(time, on){
      const T = shared.uTease.value;
      if (!on || n > 0){ T.set(-1, 0, 0); return; }
      const P = 3.4, t = Math.max(time - 0.5, 0), k = Math.floor(t / P), a = t - k * P;
      const amt = a < 2.0 ? 1 : Math.max(0, 1 - (a - 2.0) / 0.9);
      T.set(TEASE[k % TEASE.length], 14 + 120 * a + 300 * a * a, amt);
    },
    // a plate's arrival: 0 before its district inks, 1 once it has dropped in
    arrival(d, time){ return st[d].on ? ease((time - st[d].t0) / 0.45) : 0; },
  };
  return api;
}
