// The camera's path through the hall, in world metres. The floor is y = -12. Yaw 0 looks down the hall (-z).
import * as THREE from 'three';
import { FLY, TURN } from './timeline.js';

export const FLOOR = -12;
// where the camera ends, facing the empty week: it stands at z with the sheet d metres ahead of it (after the turn, +z)
export const FINAL = { x: 0, h: 6, z: -40, d: 10, fov: 50 };
const smooth = (x) => x * x * x * (x * (x * 6 - 15) + 10);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const mix = (a, b, t) => a + (b - a) * t;

// where the camera stands for the hero: high over the near end of the week, looking down its length
export function heroPose(aspect){
  const tall = aspect < 1;
  return { x: tall ? 0 : 4.5, h: tall ? 20 : 11, z: tall ? 55 : 58, yaw: tall ? 0 : -0.3, pitch: tall ? -0.44 : -0.24, fov: tall ? 72 : 60 };
}
// the end of the flight into the room, where the camera turns round
export function turnPose(aspect){
  return { x: FINAL.x, h: 5.4, z: FINAL.z, yaw: 0, pitch: -0.2, fov: aspect < 1 ? 70 : 60 };
}

const P = { x: 0, h: 0, z: 0, yaw: 0, pitch: 0, fov: 56, roll: 0 };
// p is the whole timeline, 0..1 (windows in timeline.js).
export function poseAt(p, aspect, time){
  const a = heroPose(aspect), b = turnPose(aspect);
  const f = smooth(clamp01((p - FLY[0]) / (FLY[1] - FLY[0])));
  const t = smooth(clamp01((p - TURN[0]) / (TURN[1] - TURN[0])));
  // the flight accelerates through the middle: z follows f, and the camera dips low over the streams
  P.z = mix(a.z, b.z, f);
  P.x = mix(a.x, b.x, f);
  P.h = mix(a.h, b.h, f) + 3.2 * Math.sin(Math.PI * f);
  P.pitch = mix(a.pitch, b.pitch, f);
  P.fov = mix(a.fov, b.fov, f);
  P.yaw = mix(a.yaw, 0, f) + Math.PI * t;
  // the swing: the camera comes up level as it turns, and the view settles
  P.pitch = mix(P.pitch, 0.0, t);
  P.h = mix(P.h, FINAL.h, t);
  P.x = mix(P.x, FINAL.x, t);
  P.fov = mix(P.fov, FINAL.fov, t);
  P.roll = 0.05 * Math.sin(Math.PI * t);
  return P;
}

const _d = new THREE.Vector3();
export function applyPose(camera, P, aspect){
  camera.position.set(P.x, FLOOR + P.h, P.z);
  const cp = Math.cos(P.pitch);
  _d.set(Math.sin(P.yaw) * cp, Math.sin(P.pitch), -Math.cos(P.yaw) * cp);
  camera.up.set(0, 1, 0);
  camera.lookAt(camera.position.x + _d.x, camera.position.y + _d.y, camera.position.z + _d.z);
  if (P.roll) camera.rotateZ(P.roll);
  camera.fov = P.fov;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
