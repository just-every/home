// Projection helpers shared by labels, picking and the shader: where the drum's axis vanishes on screen,
// the focal length in device px, and world points to CSS px.
import * as THREE from 'three';

const _v = new THREE.Vector3(), _far = new THREE.Vector3(0, 0, -1e5);

export function makeLens(){
  return { vp: new THREE.Vector2(), focal: 1000 };
}

// after the camera is posed: where the drum axis vanishes (NDC), and the focal length in device px
export function updateLens(lens, camera, resY){
  _v.copy(camera.position).add(_far).project(camera);
  lens.vp.set(_v.x, _v.y);
  lens.focal = 0.5 * resY * camera.projectionMatrix.elements[5];
}

// project a world point to CSS px into out (a fresh array if none is given); null if behind the camera
export function projectPx(camera, p, w, h, out = [0, 0]){
  _v.copy(p).project(camera);
  if (_v.z > 1 || _v.z < -1) return null;
  out[0] = ((_v.x + 1) / 2) * w; out[1] = ((1 - _v.y) / 2) * h;
  return out;
}
