// A true two-point perspective: the camera looks level (so verticals stay vertical), turned so the grid's two axes
// vanish at about 3% and 82% of a landscape screen, and its principal point is shifted so the horizon sits just
// under the hero's words. Moving the camera never moves the vanishing points, so parallax and leaning keep them.
import * as THREE from 'three';
import { H } from './hall.js';

export const YAW = Math.PI / 2 - H.ALPHA;   // the view axis, turned from -Z toward -X
const fwd = new THREE.Vector3(-Math.sin(YAW), 0, -Math.cos(YAW));
const right = new THREE.Vector3(Math.cos(YAW), 0, -Math.sin(YAW));
export const AXES = { fwd, right };

export function focalOf(w, h){ return Math.max(0.388 * w, 0.36 * h); }

// pose: aspect, focal length, horizon at hy (0 top .. 1 bottom), eye at base + offset
export function poseCamera(cam, w, h, hy, eye){
  const f = focalOf(w, h);
  cam.aspect = w / h;
  cam.fov = (2 * Math.atan(h / 2 / f) * 180) / Math.PI;
  cam.updateProjectionMatrix();
  cam.projectionMatrix.elements[9] = 2 * hy - 1;
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.position.copy(eye);
  cam.rotation.set(0, YAW, 0);
  cam.updateMatrixWorld();
  return f;
}

const _v = new THREE.Vector3();
// world point to CSS px; null when behind the camera
export function toPx(cam, p, w, h, out = [0, 0]){
  _v.copy(p).applyMatrix4(cam.matrixWorldInverse);
  if (_v.z > -0.1) return null;
  _v.applyMatrix4(cam.projectionMatrix);
  out[0] = ((_v.x + 1) / 2) * w; out[1] = ((1 - _v.y) / 2) * h;
  return out;
}

// the two vanishing points in CSS px
export function vanishing(cam, w, h){
  const far = 1e6;
  const l = toPx(cam, _l.copy(cam.position).addScaledVector(new THREE.Vector3(-1, 0, 0), far), w, h, [0, 0]);
  const r = toPx(cam, _l.copy(cam.position).addScaledVector(new THREE.Vector3(0, 0, -1), far), w, h, [0, 0]);
  return { l, r };
}
const _l = new THREE.Vector3();

// CSS px to a point on the plane y = level
const _ray = new THREE.Raycaster(), _ndc = new THREE.Vector2(), _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
export function floorAt(cam, x, y, w, h, level = 0.4, out = new THREE.Vector3()){
  _ndc.set((x / w) * 2 - 1, 1 - (y / h) * 2);
  _ray.setFromCamera(_ndc, cam);
  _plane.constant = -level;
  return _ray.ray.intersectPlane(_plane, out);
}
