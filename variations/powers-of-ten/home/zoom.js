// The one camera move: from the Approve button on your sheet, back out of the hall's mouth, up over the city of
// tubes, out of the ring, to the ring standing on your own desk; then back in. Keys are world-space targets the
// camera looks at from a distance d; d is interpolated in log space and the target moves in step with it, so every
// power of ten takes the same scroll and the picture never swings.
import * as THREE from 'three';
import { RING } from './ring-math.js';

// p: timeline position; t: target; d: distance; yaw (+ looks toward -x), pitch; fov (vertical); sx, sy: where the
// target sits on screen (NDC). ph: the phone's own framing where it differs.
// c: a camera position instead of a target (the target is then c + d along the view)
export const PULL = [
  { p: 0.0, t: [5.85, -10.6, -3.45], d: 1.15, yaw: 0.05, pitch: -0.5, fov: 46, sx: 0.36, sy: -0.4, ph: { sx: 0.0, sy: -0.52, d: 1.5 } },
  { p: 0.045, t: [5.85, -10.6, -3.45], d: 1.15, yaw: 0.05, pitch: -0.5, fov: 46, sx: 0.36, sy: -0.4, ph: { sx: 0.0, sy: -0.52, d: 1.5 } },
  { p: 0.13, t: [6.0, -10.8, -3.9], d: 6.5, yaw: 0.1, pitch: -0.42, fov: 50, sx: 0.22, sy: -0.3, ph: { sx: 0.0, sy: -0.4 } },
  { p: 0.22, t: [5.0, -11.0, -24], d: 30, yaw: 0.0, pitch: -0.2, fov: 54, sx: 0.0, sy: -0.05 },
  { p: 0.32, t: [0.0, -4.0, -90], d: 165, yaw: 0.0, pitch: -0.12, fov: 52, sx: 0.0, sy: -0.15 },
  { p: 0.42, t: [-150, 0, -1100], d: 1900, yaw: 0.22, pitch: -0.4, fov: 52, sx: 0.0, sy: 0.0 },
  { p: 0.52, c: [2600, 400, -400], d: 4000, yaw: 1.4, pitch: 0.42, fov: 78, sx: 0.0, sy: 0.0 },
  { p: 0.62, c: [13000, 1700, 900], d: 12000, yaw: 1.4, pitch: -0.08, fov: 56, sx: 0.0, sy: -0.1 },
  // the reveal: the ring stands three-quarters on, its lanes showing inside and out, the sheet in front of it
  { p: 0.72, t: [3000, 1500, 0], d: 24000, yaw: 1.0, pitch: -0.32, fov: 42, sx: 0.28, sy: -0.1, ph: { t: [2000, 2500, 0], d: 20000, yaw: 1.0, pitch: -0.3, sx: -0.08, sy: 0.06 } },
  { p: 0.8, t: [3000, 1500, 0], d: 24000, yaw: 1.0, pitch: -0.32, fov: 42, sx: 0.28, sy: -0.1, ph: { t: [2000, 2500, 0], d: 20000, yaw: 1.0, pitch: -0.3, sx: -0.08, sy: 0.06 } },
];
for (const k of PULL){
  if (!k.c) continue;
  const cp = Math.cos(k.pitch);
  k.t = [k.c[0] - Math.sin(k.yaw) * cp * k.d, k.c[1] + Math.sin(k.pitch) * k.d, k.c[2] - Math.cos(k.yaw) * cp * k.d];
}
// the dive: the same stations backwards, faster
const DIVE_AT = [0.8, 0.84, 0.875, 0.905, 0.93, 0.955, 0.98, 1.0];
export const KEYS = [...PULL];
PULL.slice(1, 9).reverse().forEach((k, i) => { if (i) KEYS.push({ ...k, p: DIVE_AT[i] }); });
KEYS.push({ ...PULL[0], p: 1.0001 });
export const END_P = 0.8;      // the reveal holds from here; the dive starts after

const smooth = (x) => x * x * (3 - 2 * x);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const DWELL = 0.45;
const _t = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _dir = new THREE.Vector3();

// the pose at timeline p, written into out: { pos, target, d, fov, sx, sy, seg }
export function poseAt(p, aspect, out){
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
  const A = KEYS[i], B = KEYS[i + 1];
  const x = clamp01((p - A.p) / Math.max(B.p - A.p, 1e-6));
  const e = x + DWELL * (smooth(x) - x);
  const phone = aspect < 0.9;
  const g = (k, n) => (phone && k.ph && k.ph[n] !== undefined ? k.ph[n] : k[n]);
  const la = Math.log(g(A, 'd')), lb = Math.log(g(B, 'd'));
  const d = Math.exp(la + (lb - la) * e);
  // the target moves in step with the distance, so it never outruns the frame
  const dA = g(A, 'd'), dB = g(B, 'd');
  const u = Math.abs(dB - dA) > 1e-6 ? (d - dA) / (dB - dA) : e;
  _a.fromArray(g(A, 't')); _b.fromArray(g(B, 't'));
  out.target.copy(_a).lerp(_b, u);
  const L = (n) => g(A, n) + (g(B, n) - g(A, n)) * e;
  const yaw = L('yaw'), pitch = L('pitch');
  _dir.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  out.pos.copy(out.target).addScaledVector(_dir, -d);
  out.dir.copy(_dir);
  out.d = d; out.fov = L('fov'); out.sx = L('sx'); out.sy = L('sy');
  return out;
}

export function makePose(){
  return { pos: new THREE.Vector3(), target: new THREE.Vector3(), dir: new THREE.Vector3(), d: 1, fov: 50, sx: 0, sy: 0 };
}

const _v = new THREE.Vector3();
export function applyPose(camera, pose, aspect, ctx){
  camera.position.copy(pose.pos);
  camera.up.set(0, 1, 0);
  // pointer parallax, a touch, proportional to the distance
  _v.copy(pose.target);
  _v.x += ctx.px * 0.012 * pose.d; _v.y -= ctx.py * 0.008 * pose.d;
  camera.lookAt(_v);
  let fov = pose.fov;
  if (aspect < 1.25){
    const k = Math.min(Math.pow(1.25 / aspect, 0.62), 2.0);
    fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * k));
  }
  camera.fov = fov;
  camera.aspect = aspect;
  camera.near = Math.min(Math.max(pose.d * 0.02, 0.05), 600);
  camera.far = Math.max(pose.d * 40, 3000);
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8] = -pose.sx;
  camera.projectionMatrix.elements[9] = -pose.sy;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
}

// critically damped spring for the scroll position (as the hall's own), never carried past its target
export function makeSpring(stiffness = 30){
  const w = Math.sqrt(stiffness);
  return {
    x: 0, v: 0,
    step(target, dt){
      const e = this.x - target, k = this.v + w * e, ex = Math.exp(-w * dt);
      const x = target + (e + k * dt) * ex;
      const v = (this.v - w * k * dt) * ex;
      if ((x - target) * e < 0){ this.x = target; this.v = 0; } else { this.x = x; this.v = v; }
      return this.x;
    },
    set(x){ this.x = x; this.v = 0; },
  };
}
