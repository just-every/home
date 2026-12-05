// The camera and the scroll beats. Poses live in drum coordinates (s = metres round the circumference from your
// desk's column, h = height above the surface, z = down the axis). Two inputs: the lift (Enter, eased in main.js)
// carries the typing pose up to the axis over the working hall; scroll then carries it down the hall for
// "{Name} never closes." Scrolling past the hero without pressing Enter lifts the camera too.
import * as THREE from 'three';
import { W, drumPoint, phiOf } from './world.js';

// shift = lens shift in NDC (where the view axis lands on screen), fov = vertical degrees
const TYPE = { s: -W.SOFF, h: 3.4, z: 9.5, yaw: 0, pitch: -0.13, roll: 0, sx: 0, sy: -0.34, fov: 58 };
const LIFT = { s: -W.SOFF, h: 12, z: -22, yaw: 0, pitch: 0, roll: 1, sx: 0, sy: 0.02, fov: 66 };
const DEEP = { s: -W.SOFF, h: 12, z: -190, yaw: 0, pitch: 0, roll: 2.2, sx: 0, sy: 0, fov: 76 };
const LOW = { s: -W.SOFF + 1.4, h: 3.0, z: -330, yaw: 0, pitch: -0.06, roll: 0.4, sx: 0.18, sy: -0.3, fov: 60 };
// narrow screens: the copy stacks, so the typing pose sits the horizon a little lower
const PHONE_TYPE = { h: 4.6, z: 5, sy: -0.05, pitch: -0.34 };
const KEYS = ['s', 'h', 'z', 'yaw', 'pitch', 'roll', 'sx', 'sy', 'fov'];

export const HERO_END = 0.16;      // the track fraction the hero holds for

const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
export const smooth = (x) => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const band = (p, a, b, c, d) => clamp01((p - a) / (b - a)) * (1 - clamp01((p - c) / (d - c)));
const P = {}, Q = {};
function mix(a, b, t, out){ for (const k of KEYS) out[k] = a[k] + (b[k] - a[k]) * t; return out; }

// one state object, rewritten each frame
const S = { hero: 1, never: 0, lift: 0, travel: 0, speed: 1, hour: 18, plateZ: 0, plateH: 2, plateM: 1, cone: 1, tint: 0 };
let neverV = 0, heroV = 1;
// dt (s) eases "never closes" in and out; snap (still, reduced motion) sets it at once
// target: the scroll's own position (p is the spring that follows it); the copy's fades go by where the scroll is
export function storyState(p, lift, dt = 0, snap = false, target = p){
  S.lift = Math.max(lift, smooth(p / HERO_END));
  S.travel = smooth((p - HERO_END) / (1 - HERO_END));
  // the hero's copy goes on its own over a fifth of a second once the scroll passes the line (no half-faded rest)
  const heroWant = target < 0.1 ? 1 : 0;
  heroV = snap ? heroWant : heroV + (heroWant - heroV) * (1 - Math.exp(-dt * 12));
  if (Math.abs(heroWant - heroV) < 0.004) heroV = heroWant;
  S.hero = heroV;
  // in as soon as the hero has gone, with no empty stretch between: it comes in on its own over a third of a second
  // once the scroll passes the line, so it never rests half-faded under the paper wherever the scroll stops
  const want = target > 0.12 ? 1 : 0;
  neverV = snap ? want : neverV + (want - neverV) * (1 - Math.exp(-dt * 10));
  if (Math.abs(want - neverV) < 0.004) neverV = want;
  S.never = neverV;
  // time-lapse: the lanes run faster and faster through the night, and settle for the morning
  S.speed = 1 + 26 * band(p, 0.2, 0.45, 0.82, 0.97);
  S.hour = 18 + 15 * clamp01((p - 0.18) / 0.78);        // 18:00 to 09:00 the next morning
  // the plates hang low over the near desks while you type, and high down the hall once it lifts
  // (plateZ is set against the camera in main.js: the plates always hang a little way ahead of it)
  S.plateH = 1.9 + 2.7 * S.lift;
  S.plateM = 1 + 1.3 * S.lift;
  // the vault over the headline stays quiet while you type; the lifted hall shows all of it
  S.cone = 0.5 * (1 - S.lift);
  S.tint = 0.1 + 0.9 * S.lift;
  return S;
}

const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3(), _up = new THREE.Vector3();
const AXIS = new THREE.Vector3(0, 0, -1);

// ctx: aspect, px, py (pointer parallax), time, kick (a keystroke's small push)
export function applyCamera(camera, st, ctx){
  const phone = ctx.aspect < 0.9;
  const type = phone ? { ...TYPE, ...PHONE_TYPE } : TYPE;
  mix(type, LIFT, smooth(st.lift), P);
  if (st.travel > 0){
    const t = st.travel;
    if (t < 0.55) mix(P, DEEP, smooth(t / 0.55), Q); else mix(mix(P, DEEP, 1, Q), LOW, smooth((t - 0.55) / 0.45), Q);
    Object.assign(P, Q);
  }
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
  camera.up.copy(_up.copy(U).applyAxisAngle(dir, roll));
  camera.lookAt(_v.copy(camera.position).add(dir));

  let fov = P.fov + 2.2 * ctx.kick;
  if (ctx.aspect < 1.25){
    const k = Math.min(Math.pow(1.25 / ctx.aspect, 0.62), 2.0);
    fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * k));
  }
  camera.fov = fov;
  camera.aspect = ctx.aspect;
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8] = -(phone ? 0 : P.sx);
  camera.projectionMatrix.elements[9] = -P.sy;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
}

// critically damped spring for the scroll position, never carried past its target
export function makeSpring(stiffness = 42){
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
