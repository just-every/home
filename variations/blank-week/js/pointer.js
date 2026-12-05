// Which day the pointer is over: a ray from the camera through the pointer, down to the sheet on the floor.
import * as THREE from 'three';
import { CAL } from './layout.js';

const ray = new THREE.Raycaster();
const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -CAL.y);
const hit = new THREE.Vector3(), ndc = new THREE.Vector2();

// returns the day, and sets pointer.along to how far down the day (0 morning, 1 evening) the ray lands
export const spot = { along: 0 };
export function dayAt(camera, canvas, clientX, clientY){
  const r = canvas.getBoundingClientRect();
  ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (!ray.ray.intersectPlane(floor, hit)) return -1;
  if (hit.z < CAL.zHead0 || hit.z > CAL.zNear || hit.x < CAL.x0 || hit.x > CAL.x1) return -1;
  spot.along = Math.min(Math.max((hit.z - CAL.zFar) / (CAL.zNear - CAL.zFar), 0), 1);
  return Math.min(6, Math.floor((hit.x - CAL.x0) / CAL.colW));
}
