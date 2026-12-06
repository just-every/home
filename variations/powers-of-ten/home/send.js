// The last beat: one sheet comes out of the ring. With the ring standing on your bare desk, Nectar's lane lights and a
// run travels round it to the ring's foot; there the sheet opens out of the lane across the ring's floor, lying curled
// to it in the lane's colour and printing white; slides out through the ring's mouth; and comes down onto the desk in
// front of you, flattening, growing to its size and turning as it glides to rest. All of that follows the scroll (u,
// 0..1, from the timeline in zoom.js). Approved, it takes a seal, goes back the way it came into the lane, and every
// lane of the ring runs with colour from the foot round (the flood, macro-frag.js).
import * as THREE from 'three';
import { RING } from './ring-math.js';
import { DESK, LANDING } from './giant.js';
import { SHEET_BEAT } from './zoom.js';

const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const sm = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
// the scroll's share of the beat at timeline position p
export const sendAt = (p) => clamp01((p - SHEET_BEAT[0]) / (SHEET_BEAT[1] - SHEET_BEAT[0]));

const RUN_TO = 0.14;          // u by which the lane's run has reached the foot
const OPEN = [0.11, 0.24];    // the sheet opens out of the lane across the floor
const OUT = [0.24, 0.42];     // and slides out through the mouth; from there it glides to rest at u = 1
const IN_SC = 0.45;           // its size while in the ring: as wide as the lanes
const LIFT = 40;              // metres above the ring's floor (over the tubes) where it lies in the lane
// clear of the mouth: the band's half width, the sheet's half width in the ring, and a little air
const OUT_X = RING.HALF + 0.5 * DESK.SHEET[0] * IN_SC + 150;
const SEAL = 0.45, BACK = 1.2;    // approved: s the seal takes, s back into the lane
export const FLOOD_AT = SEAL + 0.1;   // s after the press the colour starts round the ring: as the sheet sets off home
// the glide: from just outside the mouth, level for a moment, then down onto the desk where it rests
const P = [
  new THREE.Vector3(OUT_X, RING.G + LIFT, 0),
  new THREE.Vector3(OUT_X + 1300, RING.G + LIFT, -300),
  new THREE.Vector3(LANDING.at.x - 1000, LANDING.at.y + 60, LANDING.at.z + 300),
  LANDING.at.clone(),
];
const bez = (t, out) => {
  const a = 1 - t;
  return out.set(0, 0, 0).addScaledVector(P[0], a * a * a).addScaledVector(P[1], 3 * a * a * t)
    .addScaledVector(P[2], 3 * a * t * t).addScaledVector(P[3], t * t * t);
};

export function setupSend(macro, { instant = false } = {}){
  const { sheet, own } = macro;
  const bend = sheet.material.uniforms.uBend, bendR = sheet.material.uniforms.uBendR;
  const S = { approved: false, t0: 0, u: 0 };

  // the sheet at u (OPEN[0]: a strip along the lane; 1: at rest on the desk)
  function place(u){
    const o = sm((u - OPEN[0]) / (OPEN[1] - OPEN[0]));
    const g = clamp01((u - OUT[1]) / (1 - OUT[1]));
    if (g > 0) bez(sm(g), sheet.position);
    else sheet.position.set(OUT_X * sm((u - OUT[0]) / (OUT[1] - OUT[0])), RING.G + LIFT, 0);
    const sc = IN_SC + (1 - IN_SC) * sm(g / 0.9);
    sheet.scale.set(sc * (0.04 + 0.96 * o), 1, sc);
    sheet.rotation.set(0, LANDING.yaw * sm((g - 0.1) / 0.8), 0);
    bend.value = 1 - sm(g / 0.3);
    bendR.value = (RING.R - LIFT) / sc;
    own.uPrint.value = sm((u - OPEN[0]) / 0.15);
  }
  // Nectar's lane, lit (0..1), its run round the ring at the foot by RUN_TO
  function lane(u, amount){
    own.uSend.value.set(amount, Math.PI * RING.R * (1 - sm(u / RUN_TO)));
  }

  return {
    sheet,
    // the sheet is at rest on the desk, waiting for you
    settled: () => !S.approved && S.u >= 0.985,
    approved: () => S.approved,
    // approved, and the seal still being pressed on (the sheet has not lifted yet)
    sealing: (time) => S.approved && !instant && time - S.t0 < SEAL,
    approve(time){
      if (S.approved || S.u < 0.985) return false;
      S.approved = true; S.t0 = time;
      // with the clock stopped (reduced motion) the answer shows at once: the sheet back in, the ring in colour
      const t = instant ? time - 10 : time;
      own.uSeal.value.set(t, 1);
      own.uFlood.value.set(t + FLOOD_AT, 1);
      return true;
    },
    update(u, time){
      S.u = u;
      // scrolled back to before the sheet came out: the next time it comes out it waits again
      if (S.approved && u < 0.02){
        S.approved = false;
        own.uSeal.value.set(-99, 0); own.uFlood.value.set(-99, 0);
      }
      if (!S.approved){
        sheet.visible = u > OPEN[0];
        if (sheet.visible) place(u);
        lane(u, sm(u / 0.05) * (1 - sm((u - 0.3) / 0.25)));
        return;
      }
      // approved: the seal lands, then the sheet goes back the way it came, gathering speed, into the lane, which lights
      const a = instant ? SEAL + BACK : time - S.t0;
      const k = clamp01((a - SEAL) / BACK);
      sheet.visible = k < 1;
      if (sheet.visible) place(1 - (1 - OPEN[0]) * Math.pow(k, 1.5));
      lane(RUN_TO, sm(k / 0.4) * (1 - sm((a - SEAL - BACK) / 0.6)));
    },
  };
}
