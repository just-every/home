// Scroll timeline: five beats. Camera keys live in drum coordinates
// (s = metres around the circumference from your desk's column, h = height above the surface, z = axis).
import * as THREE from 'three';
import { W, drumPoint, phiOf } from './world.js';

// shift = lens shift in NDC (where the view axis lands on screen), fov = vertical degrees
const KEYS = [
  { p: 0.0, s: -0.35, h: 2.65, z: 0.93, yaw: 0, pitch: -0.14, roll: 0, sx: 0.375, sy: -0.41, fov: 54 },
  { p: 0.25, s: -0.35, h: 7.5, z: -26, yaw: 0.0, pitch: -0.06, roll: 0, sx: 0.12, sy: 0.18, fov: 58 },
  { p: 0.5, s: -W.SOFF, h: 12.0, z: -64, yaw: 0.0, pitch: 0.0, roll: 1, sx: 0.0, sy: 0.0, fov: 62 },
  { p: 0.8, s: -0.3, h: 3.0, z: -1.7, yaw: 0.0, pitch: -0.42, roll: 0, sx: 0.32, sy: -0.12, fov: 50 },
  { p: 1.0, s: 0.4, h: 2.9, z: -1.4, yaw: 0.0, pitch: -0.55, roll: 0, sx: 0.5, sy: 0.0, fov: 50 },
];
// ?tool=<slug> on a floor column: the landing stands over that column's lane instead of yours (focus.js)
export function shiftLanding(ds){ KEYS[0].s += ds; SEG = null; }
// on narrow screens the copy stacks above, so the subject sits lower and more central
const PHONE = [
  { sx: 0.02, sy: -0.34, pitch: -0.13 }, { sx: 0.0, sy: -0.2 }, { sx: 0.0, sy: -0.18 }, { sx: 0.05, sy: -0.46 }, { sx: 0.32, sy: -0.4 },
];

const smooth = (x) => x * x * x * (x * (x * 6 - 15) + 10);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);

// Timing within each segment. The path is unchanged (the keys interpolated linearly in s, h, z, pitch, fov and
// lens shift); only how fast it is travelled changes. Each segment is re-parametrised by the picture's own
// speed: at load, a few hundred points on the drum and the desk tops in front of the camera are projected at
// successive poses and their upper-quartile on-screen movement (the near desks) is accumulated, so the image moves at an even pace through
// a segment instead of crawling high up and racing near the desks. A soft dwell at each key (half a quintic)
// keeps the beats as resting places without full stops.
const DWELL = 0.55;
const N = 128;
let SEG = null;
function buildTiming(){
  SEG = [];
  const cam = new THREE.PerspectiveCamera(50, 1.6, 0.25, 9000), ctx = { aspect: 1.6, px: 0, py: 0, time: 0 };
  const pts = [], tmp = new THREE.Vector3(), d = [];
  const DZ = [2, 4, 7, 11, 17, 26, 40, 60];
  for (let i = 0; i < KEYS.length - 1; i++){
    const cum = new Float64Array(N + 1);
    for (let j = 1; j <= N; j++){
      poseAt(cam, i, (j - 1) / N, ctx);
      pts.length = 0;
      for (let k = 0; k < 32; k++) for (const dz of DZ) for (const h of [0, 1.0]){
        pts.push(drumPoint((k / 32 - 0.5) * W.PER, h, cam.position.z - dz, new THREE.Vector3()));
      }
      const a0 = pts.map((p) => tmp.copy(p).project(cam).clone());
      poseAt(cam, i, j / N, ctx);
      d.length = 0;
      pts.forEach((p, k) => {
        const q = tmp.copy(p).project(cam), q0 = a0[k];
        if (Math.abs(q0.x) < 1 && Math.abs(q0.y) < 1 && q0.z < 1 && q.z < 1) d.push(Math.hypot((q.x - q0.x) * 720, (q.y - q0.y) * 450));
      });
      d.sort((x, y) => x - y);
      cum[j] = cum[j - 1] + (d.length ? d[Math.floor(0.75 * d.length)] : 0) + 1e-3;   // the faster quarter: near desks
    }
    for (let j = 0; j <= N; j++) cum[j] /= cum[N];
    SEG.push(cum);
  }
}
// segment i at timeline fraction x: the parameter t along the path
function retime(i, x){
  const y = x + DWELL * (smooth(x) - x);
  const cum = SEG[i];
  let lo = 0, hi = N;
  while (hi - lo > 1){ const m = (lo + hi) >> 1; if (cum[m] < y) lo = m; else hi = m; }
  const f = cum[hi] > cum[lo] ? (y - cum[lo]) / (cum[hi] - cum[lo]) : 0;
  return (lo + f) / N;
}
const band = (p, a, b, c, d) => clamp01((p - a) / (b - a)) * (1 - clamp01((p - c) / (d - c)));

// the risen hall's copy (the change named, and its switch): it lands over the rise and stays to the end of the track,
// so it is there whenever the risen hall is on screen. main.js also reads it at the scroll target, so a jump past
// the rise never shows it trailing behind the eased camera
export const riseCopy = (p) => clamp01((p - 0.12) / 0.07);
// one state object, rewritten each frame (no per-frame allocation)
const S = { copy: [0, 0, 0, 0, 0], tint: 0, plates: 0, cone: 0, trays: 0, controls: 0 };
export function storyState(p){
  S.copy[0] = 1 - clamp01((p - 0.05) / 0.08);
  // the risen hall: the change named as it happens, with the switch to see it again (rented / yours)
  S.copy[1] = riseCopy(p);
  S.copy[2] = band(p, 0.35, 0.42, 0.56, 0.63);
  // the dive from the axis back to your desk carries the most image motion, so it has the most scroll (0.5-0.8);
  // the policy beat and the close beat keep their lengths, moved along with it
  S.copy[3] = band(p, 0.68, 0.76, 0.86, 0.9);
  S.copy[4] = clamp01((p - 0.9) / 0.06);
  // the districts' second inks: barely there on the landing, printed in as the camera rises into the drum
  S.tint = 0.05 + 0.95 * band(p, 0.08, 0.4, 0.6, 0.78);
  S.plates = band(p, 0.15, 0.32, 0.62, 0.7);
  S.cone = 1 - clamp01((p - 0.04) / 0.14);
  S.trays = band(p, 0.67, 0.77, 0.89, 0.96);
  // approve / reject sit with the sheet whenever the camera is over your desk with the sheet on it
  S.controls = Math.max(1 - clamp01((p - 0.04) / 0.06), clamp01((p - 0.94) / 0.04));
  return S;
}

const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3(), _up = new THREE.Vector3();
const AXIS = new THREE.Vector3(0, 0, -1);

// poses the camera for timeline position p
export function applyCamera(camera, p, ctx){
  if (!SEG) buildTiming();
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
  poseAt(camera, i, retime(i, clamp01((p - KEYS[i].p) / (KEYS[i + 1].p - KEYS[i].p))), ctx);
}

// the camera at parameter t along segment i of the path
function poseAt(camera, i, t, ctx){
  const a = KEYS[i], b = KEYS[i + 1];
  const L = (k) => a[k] + (b[k] - a[k]) * t;
  const phone = ctx.aspect < 0.9;
  const sx = phone ? PHONE[i].sx + (PHONE[i + 1].sx - PHONE[i].sx) * t : L('sx');
  const sy = phone ? PHONE[i].sy + (PHONE[i + 1].sy - PHONE[i].sy) * t : L('sy');

  const s = L('s'), h = L('h'), z = L('z');
  const yaw = L('yaw') + ctx.px * 0.0175;   // pointer parallax, half of v3's: calmer, still alive
  const pa = phone && PHONE[i].pitch !== undefined ? PHONE[i].pitch : a.pitch;
  const pb = phone && PHONE[i + 1].pitch !== undefined ? PHONE[i + 1].pitch : b.pitch;
  const pitch = pa + (pb - pa) * t - ctx.py * 0.011;
  const roll = L('roll') * 0.16 * Math.sin(ctx.time * 0.11);
  const th = phiOf(s);
  drumPoint(s, h, z, camera.position);
  const T = _r.set(Math.cos(th), Math.sin(th), 0);
  const U = _u.set(-Math.sin(th), Math.cos(th), 0);
  const A = AXIS;
  const dir = _f.copy(A).multiplyScalar(Math.cos(pitch) * Math.cos(yaw))
    .addScaledVector(T, Math.sin(yaw) * Math.cos(pitch))
    .addScaledVector(U, Math.sin(pitch)).normalize();
  // camera up: the drum's local up, rolled about the view direction
  const up = _up.copy(U).applyAxisAngle(dir, roll);
  camera.up.copy(up);
  camera.lookAt(_v.copy(camera.position).add(dir));

  // cover at any aspect: keep a minimum horizontal reach on tall screens
  let fov = L('fov');
  if (ctx.aspect < 1.25){
    const k = Math.min(Math.pow(1.25 / ctx.aspect, 0.62), 2.0);
    fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * k));
  }
  camera.fov = fov;
  camera.aspect = ctx.aspect;
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8] = -sx;
  camera.projectionMatrix.elements[9] = -sy;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
}

// critically damped spring for the scroll position, stepped exactly (not by Euler), and never carried past its
// target: if a step would cross the target it lands there and stops, so the camera never overshoots a beat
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
