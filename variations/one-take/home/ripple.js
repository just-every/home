// The ripple: one ring that runs out from any desk round the drum and away along it, lifting desks as it passes
// (waveAt in glsl-common.js) and tinting what it crosses with a pastel band (inkfrag.js). One at a time: a new one
// takes over from the last.
import * as THREE from 'three';

const INKS = {
  verm: new THREE.Vector3(0.97, 0.62, 0.52),
  sky: new THREE.Vector3(0.5, 0.76, 0.88),
  gold: new THREE.Vector3(0.93, 0.80, 0.52),
};

export function setupRipple(shared){
  let t0 = -1, amp = 0.55, glow = 0, scoped = false;
  return {
    clear(){ t0 = -1; },
    // scoped: the ripple belongs to a stretch of the flight and fades with it (update's k)
    fire(time, { col = 0, row = 0, amp: a = 0.55, ink = 'sky', glow: g = 0.6, scoped: sc = false } = {}){
      t0 = time; amp = a; glow = g; scoped = sc;
      shared.uRingO.value.set(col, row);
      shared.uRingInk.value.copy(INKS[ink] || INKS.sky);
    },
    update(time, k = 1){
      const ra = t0 >= 0 ? time - t0 : -1;
      const f = scoped ? k : 1;
      // fast enough to cross the whole hall (and up over the vault) in a few seconds
      shared.uRingFront.value = ra >= 0 && ra < 30 ? 6 * ra + 10 * ra * ra : -1;
      shared.uRingAmp.value = ra >= 0 ? f * amp * Math.exp(-ra / 9) * Math.min(ra / 0.2, 1) : 0;
      shared.uRingGlow.value = ra >= 0 ? f * glow * Math.exp(-ra / 5) : 0;
    },
  };
}
