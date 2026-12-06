// World points to CSS px, for the labels and the Approve button.
import * as THREE from 'three';

const _v = new THREE.Vector3();

// project a world point to CSS px into out (a fresh array if none is given); null if behind the camera
export function projectPx(camera, p, w, h, out = [0, 0]){
  _v.copy(p).project(camera);
  if (_v.z > 1 || _v.z < -1) return null;
  out[0] = ((_v.x + 1) / 2) * w; out[1] = ((1 - _v.y) / 2) * h;
  return out;
}
