import * as THREE from 'three';

const D2R = Math.PI / 180;

// place the camera from a shot, with a breath of drift and a lean toward the pointer
export function applyShot(camera, shot, t, mx, my) {
  const drift = 0.18;
  camera.position.set(shot.x + Math.sin(t * 0.21) * drift + mx * 0.7, shot.y + Math.sin(t * 0.17) * drift * 0.5, shot.z);
  const pitch = (shot.pitch - my * 0.5) * D2R, yaw = (shot.yaw - mx * 1.2) * D2R;
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  camera.lookAt(camera.position.clone().add(dir));
  const sy = shot.shiftY || 0;
  if (camera.fov !== shot.fov || camera.userData.sy !== sy) {
    camera.fov = shot.fov; camera.userData.sy = sy;
    const w = innerWidth, h = innerHeight;
    if (sy) camera.setViewOffset(w, h, 0, -sy * h, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
}

// the ground point under a screen point (ndc), on the plane at half a tile's height (lowered by `drop` where the field
// bends away)
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3), hit = new THREE.Vector3();
export function groundAt(camera, nx, ny, drop = 0) {
  plane.constant = -0.3 + drop;
  ray.setFromCamera({ x: nx, y: ny }, camera);
  return ray.ray.intersectPlane(plane, hit) ? hit : null;
}
