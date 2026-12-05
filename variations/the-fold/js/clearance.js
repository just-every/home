// Paper never crosses the words. While the sheet folds or unfolds its panels rise toward the camera; for as long as
// that lasts the camera stands back exactly as far as it must for the highest corner of the paper to stay under the
// visible headline (its band, in px from the top of the window). It stands back at once (the paper rises on springs,
// so that is smooth) and returns slowly, so it never pumps.
import * as THREE from 'three';
import { placeCamera } from './stage.js';

const MARGIN = 16;     // px of clear paper between the headline's band and the highest corner
const MAX = 4.5;       // the farthest it may stand back (times the beat's own distance)

export function createClearance(sheet, camera) {
  let k = 1;
  const v = new THREE.Vector3();

  let corners = [];
  function topAt(key, m, pose) {
    placeCamera(camera, { ...key, dist: key.dist * m }, ...pose);
    camera.updateMatrixWorld();
    let top = Infinity;
    for (const p of corners) {
      v.copy(p).project(camera);
      if (v.z < 1) top = Math.min(top, (1 - v.y) / 2 * innerHeight);
    }
    return top;
  }

  return {
    // key: the camera key; band: px the paper must stay under (0: no words to keep clear); active: the paper is
    // moving through the air; pose: the rest of placeCamera's arguments. Returns the key to place.
    fit(key, band, active, dt, pose) {
      let want = 1;
      if (active) corners = sheet.corners();
      if (active && band > 0 && topAt(key, 1, pose) < band + MARGIN) {
        let lo = 1, hi = MAX;
        for (let i = 0; i < 9; i++) {
          const m = (lo + hi) / 2;
          if (topAt(key, m, pose) < band + MARGIN) lo = m; else hi = m;
        }
        want = hi;
      }
      k = want > k ? want : k + (want - k) * (1 - Math.exp(-dt * 3));
      return k > 1.0005 ? { ...key, dist: key.dist * k } : key;
    },
  };
}
