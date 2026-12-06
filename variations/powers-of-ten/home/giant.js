// Your desk at K times its size: a slab top over a recessed body, a double-ruled writing pad and an old mug ring, and
// the one sheet that comes out of the ring onto it (send.js moves it). Laid out in the desk's own frame (x to its right,
// z toward its front), turned so that the ring, which stands at the world origin, sits back left of centre and the
// sheet lands front right.
import * as THREE from 'three';
import { RING } from './ring-math.js';
import { builder, box, toGeometry } from './geometry.js';

const S = 1.8 * RING.K, T = 0.78;
export const DESK = {
  S, YAW: 0.8,
  RING_AT: [-0.27 * S, -0.16 * S],          // where the ring stands on the top, desk frame
  SHEET_AT: [0.2 * S, 0.12 * S], SHEET_YAW: 0.1,
  PAD: [-0.68 * S, -0.5 * S, 0.66 * S, 0.44 * S],
  SHEET: [0.42 * S, 0.53 * S], SHEET_TAB: 0.08,   // a sheet's proportions (0.46 by 0.58), its tab standing proud
  MUG: [-0.065 * S, 0.32 * S, 0.053 * S],    // the mug's ring, placed by the sheet as on your desk
};

const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), DESK.YAW);
// the top's centre, placed so that RING_AT lands on the world origin, on the plane the ring stands on
const ringAt = new THREE.Vector3(DESK.RING_AT[0], 0, DESK.RING_AT[1]).applyQuaternion(rot);
const top = new THREE.Vector3(-ringAt.x, RING.BOTTOM, -ringAt.z);
// a point in the desk's frame (x right, y up from the top, z toward its front) in world space
export const deskPoint = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(rot).add(top);
// where the sheet comes to rest, and its turn there
export const LANDING = { at: deskPoint(DESK.SHEET_AT[0], 8, DESK.SHEET_AT[1]), yaw: DESK.YAW + DESK.SHEET_YAW };

// a sheet w wide and d deep, flat in x/z (+z its front edge), cut into strips across its depth so it can lie curled;
// its quad runs ext x d past the far edge for the tab (uv.y past 1 there), as the hall's sheets do
function sheetGeometry(w, d, ext, n = 24){
  const pos = [], nrm = [], uv = [], idx = [];
  const zf = -d / 2 - ext * d;
  for (let i = 0; i <= n; i++){
    const f = i / n, z = d / 2 + (zf - d / 2) * f, v = f * (1 + ext);
    pos.push(-w / 2, 0, z, w / 2, 0, z); nrm.push(0, 1, 0, 0, 1, 0); uv.push(0, v, 1, v);
    if (i < n){ const a = 2 * i; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export function buildGiantDesk(scene, deskMat, sheetMat, own){
  const dg = builder();
  box(dg, 0, (T - 0.07) * S, 0, 0.95 * S, 0.07 * S, 0.65 * S);
  box(dg, 0, ((T - 0.14) / 2) * S, 0, 0.74 * S, ((T - 0.14) / 2) * S, 0.46 * S, ['py']);
  const desk = new THREE.Mesh(toGeometry(dg), deskMat);
  deskMat.uniforms.uPart = { value: 20 };
  // the desk shares the sheet's program: it must set the curl too (to none), or it would take the sheet's
  deskMat.uniforms.uBend = { value: 0 };
  deskMat.uniforms.uBendR = { value: 1e9 };
  desk.position.set(top.x, top.y - T * S, top.z);
  desk.quaternion.copy(rot);
  desk.frustumCulled = false; desk.name = 'giant-desk';
  scene.add(desk);
  own.uPad.value.set(...DESK.PAD);
  own.uMug.value.set(...DESK.MUG);

  const sh = new THREE.Mesh(sheetGeometry(...DESK.SHEET, DESK.SHEET_TAB), sheetMat);
  sheetMat.uniforms.uPart = { value: 21 };
  sheetMat.uniforms.uBend = { value: 0 };     // how far it lies curled into the ring's floor (send.js)
  sheetMat.uniforms.uBendR = { value: 1e9 };  // the curl's radius, in the sheet's own units
  sh.frustumCulled = false; sh.name = 'giant-sheet';
  scene.add(sh);

  return { desk, sheet: sh };
}
