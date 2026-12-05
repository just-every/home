// The hero camera: one pose over the hall, a slow breathing drift and the pointer's parallax, and a lift toward the
// horizon as more of the world is handed over (lift 0..1, the lever's share). Pose keys live in drum coordinates
// (s = metres round the circumference from your desk's column, h = height above the surface, z = axis).
import * as THREE from 'three';
import { drumPoint, phiOf } from './world.js';

// shift = lens shift in NDC (where the view axis lands on screen), fov = vertical degrees
const DARK = { s: -3.2, h: 3.4, z: 2.5, yaw: 0, pitch: -0.1, fov: 58, sx: 0.0, sy: -0.16 };
// handed over, the hall is seen from higher and further in, its bright centre dropped below the copy
const LIT = { s: -3.2, h: 7.4, z: -9.0, yaw: 0, pitch: -0.02, fov: 66, sx: 0.0, sy: -0.46 };
// on narrow screens the copy stacks above and the lever is shorter: the hall sits a little lower and wider
const PHONE = { sy: -0.3, pitch: -0.16, fov: 64 };

const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3(), _up = new THREE.Vector3();
const AXIS = new THREE.Vector3(0, 0, -1);

// ctx: { aspect, px, py (pointer, -1..1), time, lift (0..1), surge (0..1: the rush at everything) }
export function poseCamera(camera, ctx){
  const k = ctx.lift;
  const L = (key) => DARK[key] + (LIT[key] - DARK[key]) * k;
  const phone = ctx.aspect < 0.9;
  // the dark hall is dead still; the camera only breathes once something is running
  const s = L('s') + 0.25 * k * Math.sin(ctx.time * 0.07);
  const h = L('h') + 0.12 * k * Math.sin(ctx.time * 0.11) + 1.6 * ctx.surge;
  const z = L('z') - 5.0 * ctx.surge;
  const yaw = L('yaw') + ctx.px * 0.03;
  const pitch = (phone ? PHONE.pitch : L('pitch')) - ctx.py * 0.018;
  const sx = L('sx'), sy = phone ? PHONE.sy : L('sy');
  const th = phiOf(s);
  drumPoint(s, h, z, camera.position);
  const T = _r.set(Math.cos(th), Math.sin(th), 0);
  const U = _u.set(-Math.sin(th), Math.cos(th), 0);
  const dir = _f.copy(AXIS).multiplyScalar(Math.cos(pitch) * Math.cos(yaw))
    .addScaledVector(T, Math.sin(yaw) * Math.cos(pitch))
    .addScaledVector(U, Math.sin(pitch)).normalize();
  camera.up.copy(_up.copy(U).applyAxisAngle(dir, 0.02 * k * Math.sin(ctx.time * 0.09)));
  camera.lookAt(_v.copy(camera.position).add(dir));

  // cover at any aspect: keep a minimum horizontal reach on tall screens
  let fov = (phone ? PHONE.fov : L('fov')) + 16 * ctx.surge;
  if (ctx.aspect < 1.25){
    const m = Math.min(Math.pow(1.25 / ctx.aspect, 0.62), 2.0);
    fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * m));
  }
  camera.fov = fov;
  camera.aspect = ctx.aspect;
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8] = -sx;
  camera.projectionMatrix.elements[9] = -sy;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
}

// critically damped spring, stepped exactly, never carried past its target
export function makeSpring(stiffness = 42){
  const w = Math.sqrt(stiffness);
  return {
    x: 0, v: 0,
    step(target, dt){
      const e = this.x - target, q = this.v + w * e, ex = Math.exp(-w * dt);
      const x = target + (e + q * dt) * ex;
      const v = (this.v - w * q * dt) * ex;
      if ((x - target) * e < 0){ this.x = target; this.v = 0; } else { this.x = x; this.v = v; }
      return this.x;
    },
    set(x){ this.x = x; this.v = 0; },
  };
}
