// Your desk at K times its size: the slab top and recessed body of the desk in the hall, its double-ruled writing pad,
// the old mug ring, and the one sheet lying beside the ring: the waiting sheet, tab and all. Laid out in the desk's own frame (x to its right, z toward its front),
// turned so that the ring, which stands at the world origin, sits back left of centre and the sheet front right.
import * as THREE from 'three';
import { RING } from './ring-math.js';
import { builder, box, sheet, toGeometry } from './geometry.js';

const S = 1.8 * RING.K, T = 0.78;
export const DESK = {
  S, YAW: 0.8,
  RING_AT: [-0.27 * S, -0.16 * S],          // where the ring stands on the top, desk frame
  SHEET_AT: [0.2 * S, 0.12 * S], SHEET_YAW: 0.1,
  PAD: [-0.68 * S, -0.5 * S, 0.66 * S, 0.44 * S],
  SHEET: [0.42 * S, 0.53 * S],               // the hall sheet's proportions (0.46 by 0.58)
  MUG: [-0.065 * S, 0.32 * S, 0.053 * S],    // the mug's ring, placed by the sheet as on your desk
};

const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), DESK.YAW);
// the top's centre, placed so that RING_AT lands on the world origin, on the plane the ring stands on
const ringAt = new THREE.Vector3(DESK.RING_AT[0], 0, DESK.RING_AT[1]).applyQuaternion(rot);
const top = new THREE.Vector3(-ringAt.x, RING.BOTTOM, -ringAt.z);
// a point in the desk's frame (x right, y up from the top, z toward its front) in world space
export const deskPoint = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(rot).add(top);

export function buildGiantDesk(scene, deskMat, sheetMat, own){
  const dg = builder();
  box(dg, 0, (T - 0.07) * S, 0, 0.95 * S, 0.07 * S, 0.65 * S);
  box(dg, 0, ((T - 0.14) / 2) * S, 0, 0.74 * S, ((T - 0.14) / 2) * S, 0.46 * S, ['py']);
  const desk = new THREE.Mesh(toGeometry(dg), deskMat);
  deskMat.uniforms.uPart = { value: 20 };
  desk.position.set(top.x, top.y - T * S, top.z);
  desk.quaternion.copy(rot);
  desk.frustumCulled = false; desk.name = 'giant-desk';
  scene.add(desk);
  own.uPad.value.set(...DESK.PAD);
  own.uMug.value.set(...DESK.MUG);

  const sg = builder();
  sheet(sg, ...DESK.SHEET, 0.08);       // its quad carries the proud tab, as the waiting sheet's does
  const sh = new THREE.Mesh(toGeometry(sg), sheetMat);
  sheetMat.uniforms.uPart = { value: 21 };
  sh.position.copy(deskPoint(DESK.SHEET_AT[0], 8, DESK.SHEET_AT[1]));
  sh.rotation.y = DESK.YAW + DESK.SHEET_YAW;
  sh.frustumCulled = false; sh.name = 'giant-sheet';
  scene.add(sh);

  return { desk, sheet: sh };
}
