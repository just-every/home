// Camera poses in drum coordinates (s = metres round the circumference from your desk's column, h = height above
// the surface, z = axis), blended by clock.js. sx, sy: lens shift in NDC (where the view axis lands on screen).
import * as THREE from 'three';
import { W, drumPoint, phiOf } from './world.js';

export const POSES = {
  // the hero: high over your desk like a plane over a city, the hall running to the horizon
  hero:   { s: 0.0, h: 3.2, z: 1.3, yaw: 0, pitch: -0.23, roll: 0, sx: 0.0, sy: -0.44, fov: 56 },
  // the same, once you have gone home: lifted away
  away:   { s: 0.0, h: 7.0, z: 5.5, yaw: 0, pitch: -0.3, roll: 0, sx: 0.0, sy: -0.5, fov: 58 },
  // 18:00: just behind your empty chair
  desk:   { s: -0.2, h: 2.5, z: 0.6, yaw: 0, pitch: -0.22, roll: 0, sx: 0.32, sy: -0.3, fov: 54 },
  // 23:00: rising, the far end of the hall low and right of the frame (clear of the line), where night comes from
  dusk:   { s: -1.5, h: 6.5, z: 1.5, yaw: 0, pitch: -0.1, roll: 0, sx: 0.3, sy: -0.2, fov: 58 },
  // 3:00: up over the hall, turned toward the on-call shelves on the right wall
  oncall: { s: -2.0, h: 7.0, z: -2.0, yaw: 0.36, pitch: 0.16, roll: 0, sx: -0.1, sy: -0.06, fov: 58 },
  // 7:00: dawn over the hall, then down onto your desk with the morning's sheets
  dawn:   { s: -1.5, h: 6.0, z: 1.0, yaw: 0, pitch: -0.12, roll: 0, sx: 0.28, sy: -0.16, fov: 58 },
  morning:{ s: 0.2, h: 3.0, z: -1.6, yaw: 0, pitch: -0.5, roll: 0, sx: 0.0, sy: 0.05, fov: 50 },
  // the lights: on the drum's axis, the whole hall of lamps round you
  axis:   { s: -W.SOFF, h: 12.0, z: -40, yaw: 0, pitch: 0.0, roll: 1, sx: 0.0, sy: 0.0, fov: 64 },
  // the close
  close:  { s: 0.0, h: 7.0, z: 8.0, yaw: 0, pitch: -0.16, roll: 0, sx: 0.0, sy: -0.12, fov: 56 },
};
// tuning aid: ?pose=name:k=v,k=v overrides one pose (on the phone too: it wins over PHONE below)
const TUNED = {};
const _q = new URLSearchParams(location.search).get('pose');
if (_q){ const [n, kv] = _q.split(':'); TUNED[n] = {}; kv.split(',').forEach((x) => { const [k, v] = x.split('='); POSES[n][k] = TUNED[n][k] = parseFloat(v); }); }
// on narrow screens the copy stacks above, so the subject sits lower and nearer the centre
const PHONE = {
  // the hero higher, so the city fills the frame down to your desk
  hero: { sy: -0.2, pitch: -0.28, h: 4.5, z: 0.2 }, away: { sy: -0.11, z: 2.0, h: 8.0 }, desk: { sx: 0.12, sy: -0.2, pitch: -0.36, h: 2.9, z: -1.2 }, morning: { sx: 0, sy: -0.15 },
  close: { sy: -0.22 }, dusk: { sx: 0.12, sy: -0.02 }, dawn: { sx: 0.1, sy: -0.02 },
};

const KEYS = ['s', 'h', 'z', 'yaw', 'pitch', 'roll', 'sx', 'sy', 'fov'];
const out = {};
// a pose between a and b (names or pose objects) at t, eased
export function blend(a, b, t, phone, target = out){
  const A = typeof a === 'string' ? withPhone(a, phone) : a, B = typeof b === 'string' ? withPhone(b, phone) : b;
  const e = t * t * (3 - 2 * t);
  for (const k of KEYS) target[k] = A[k] + (B[k] - A[k]) * e;
  return target;
}
const phoneCache = {};
function withPhone(name, phone){
  if (!phone || !PHONE[name]) return POSES[name];
  return phoneCache[name] || (phoneCache[name] = { ...POSES[name], ...PHONE[name], ...TUNED[name] });
}

const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3(), _up = new THREE.Vector3();
const AXIS = new THREE.Vector3(0, 0, -1);

export function applyPose(camera, P, ctx){
  const yaw = P.yaw + ctx.px * 0.02;
  const pitch = P.pitch - ctx.py * 0.012;
  const roll = P.roll * 0.16 * Math.sin(ctx.time * 0.11);
  const th = phiOf(P.s);
  drumPoint(P.s, P.h, P.z, camera.position);
  const T = _r.set(Math.cos(th), Math.sin(th), 0);
  const U = _u.set(-Math.sin(th), Math.cos(th), 0);
  const dir = _f.copy(AXIS).multiplyScalar(Math.cos(pitch) * Math.cos(yaw))
    .addScaledVector(T, Math.sin(yaw) * Math.cos(pitch))
    .addScaledVector(U, Math.sin(pitch)).normalize();
  const up = _up.copy(U).applyAxisAngle(dir, roll);
  camera.up.copy(up);
  camera.lookAt(_v.copy(camera.position).add(dir));
  let fov = P.fov;
  if (ctx.aspect < 1.25){
    const k = Math.min(Math.pow(1.25 / ctx.aspect, 0.62), 2.0);
    fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * k));
  }
  camera.fov = fov;
  camera.aspect = ctx.aspect;
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8] = -P.sx;
  camera.projectionMatrix.elements[9] = -P.sy;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
}
