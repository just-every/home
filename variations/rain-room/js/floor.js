// The floor under the desks (floor.glsl.js): drawn first, behind everything, writing no depth.
import * as THREE from 'three';
import { FLOOR_VERT, FLOOR_FRAG } from './shaders/floor.glsl.js';
import { DESK } from './config.js';
import { TWIST, TWIST_R } from './camera.js';

export function makeFloor(layout, W, H, dpr) {
  const { cam } = layout;
  const uniforms = {
    uRes: { value: new THREE.Vector2(W, H) }, uDpr: { value: dpr },
    uFocal: { value: cam.focal }, uEye: { value: cam.eye }, uHorizon: { value: cam.horizon },
    uAisle: { value: layout.aisleF * DESK.pitch - (DESK.pitch - DESK.w) / 2 - 6 }, uCell0: { value: layout.aisleF * DESK.pitch }, uPitch: { value: DESK.pitch },
    uRows: { value: new THREE.Vector4(layout.z0, layout.rowGap, layout.rows, layout.cols) },
    uTwist: { value: new THREE.Vector3(TWIST, cam.twist0, cam.twist1) }, uTwistR: { value: new THREE.Vector2(TWIST_R[0] * W, TWIST_R[1] * W) }, uFog: { value: new THREE.Vector2(...layout.fog) },
    uDesk: { value: new THREE.Vector2(DESK.w / 2, DESK.d) },
    uPaper: { value: new THREE.Color(0xf2ecdf) }, uInk: { value: new THREE.Color(0x243c60) },
  };
  const mat = new THREE.ShaderMaterial({ vertexShader: FLOOR_VERT, fragmentShader: FLOOR_FRAG, uniforms, depthTest: false, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return { mesh, uniforms };
}
