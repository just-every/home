// The one take: a single camera path through the drum, driven by the scroll position p (0..1), and the track the
// envelope rides a few metres ahead of it. Keys are in drum coordinates: s = metres round the circumference from your
// lane (unwrapped: the flight goes once round, leftward), h = height above the surface, z = the axis. The camera looks
// along its own direction of travel, its up is the drum's inward normal under it (so it rolls up the wall and rides
// the vault upside down), banked with the track; the track is a fixed curve in the hall, laid at (s + es, eh, z).
//
// The ride is a roller coaster: launched from a Support desk down the aisle, a slow lift up the left wall, a held
// breath over the vault, the long drop down the right wall (the fastest metres of the page), a run out over Books,
// and the last stretch home to your desk. Speed is metres of track per unit of scroll, so the keys' spacing is the
// ride's pace.
import * as THREE from 'three';
import { W, hallPoint, hallPhi } from './world.js';

export const TIE_PITCH = 0.62;      // m between sleepers (the track is built on it, and the rattle knocks on it)
const AISLE = -5.5 * W.SPS;          // the aisle left of Support's centre column (column -5)
const SUPPORT = -5 * W.SPS;
const DESK = W.DESK_TOP * 1.12;      // a floor desk's top (glsl-common.js DESK_H)
// p: scroll; s h z: where; pitch: look offset (rad, down < 0); roll: extra bank; fov; sx sy: lens shift (desktop);
// axis: 0 looks along the path, 1 down the hall; psx: lens shift on phones; lead: m the envelope rides ahead along the path
export const KEYS = [
  { p: 0.000, s: AISLE, h: 1.62, z: 420.2, pitch: -0.15, roll: 0.1, fov: 56, sx: 0.24, sy: -0.06, axis: 1, psx: -0.3, lead: 4.0 },
  { p: 0.045, s: AISLE, h: 2.05, z: 407, pitch: -0.1, roll: 0.06, fov: 62, sx: 0.18, sy: -0.04, axis: 0.6, psx: -0.24, lead: 5.0 },
  { p: 0.200, s: AISLE, h: 2.25, z: 305, pitch: -0.08, roll: 0.0, fov: 68, sx: 0.06, sy: 0.0, axis: 0.3, psx: -0.12, lead: 6.0 },
  // the turn into the lift hill: over the floor's last column, then up the left wall (shelves from s -26)
  { p: 0.240, s: -19.6, h: 2.65, z: 286, pitch: -0.05, roll: 0.0, fov: 68, sx: 0.0, sy: 0.0, axis: 0.25, psx: 0.0, lead: 6.5 },
  { p: 0.290, s: -27.5, h: 4.15, z: 270, pitch: -0.04, roll: 0.0, fov: 68, sx: 0.0, sy: 0.0, axis: 0.2, psx: 0.0, lead: 7 },
  { p: 0.350, s: -40, h: 4.85, z: 255, pitch: 0.0, roll: 0.0, fov: 68, sx: 0.0, sy: 0.0, axis: 0.2, psx: 0.0, lead: 7 },
  // the top: slow over the vault, a held breath
  { p: 0.405, s: -54, h: 5.05, z: 241, pitch: 0.06, roll: 0.0, fov: 66, sx: 0.0, sy: 0.0, axis: 0.2, psx: 0.0, lead: 7 },
  { p: 0.455, s: -63, h: 5.15, z: 232, pitch: 0.1, roll: 0.0, fov: 64, sx: 0.0, sy: 0.0, axis: 0.25, psx: 0.0, lead: 7.5 },
  { p: 0.500, s: -72, h: 5.1, z: 221, pitch: 0.02, roll: 0.0, fov: 68, sx: 0.0, sy: 0.0, axis: 0.3, psx: 0.0, lead: 7 },
  // the drop: down the right wall, fast, the envelope only a few metres ahead so the eye chases it down
  { p: 0.540, s: -86, h: 4.9, z: 188, pitch: -0.08, roll: 0.0, fov: 76, sx: 0.0, sy: 0.0, axis: 0.35, psx: 0.0, lead: 4.8 },
  { p: 0.590, s: -106, h: 4.0, z: 118, pitch: -0.08, roll: 0.0, fov: 76, sx: 0.06, sy: 0.0, axis: 0.35, psx: 0.0, lead: 4.2 },
  { p: 0.606, s: -111.15, h: 3.8, z: 101.85, pitch: -0.08, roll: 0.0, fov: 73, sx: 0.083, sy: 0.0, axis: 0.35, psx: 0.0, lead: 4.4 },
  { p: 0.632, s: -117.6, h: 2.4, z: 82, pitch: -0.08, roll: 0.0, fov: 68, sx: 0.12, sy: 0.0, axis: 0.35, psx: 0.0, lead: 5.5 },
  { p: 0.668, s: -121, h: 2.25, z: 64, pitch: -0.08, roll: 0.0, fov: 62, sx: 0.12, sy: 0.0, axis: 0.4, psx: 0.0, lead: 7 },
  // the fan: the camera comes up behind the envelope and all but holds while the three streams run out
  { p: 0.705, s: -122.6, h: 4.4, z: 54, pitch: -0.4, roll: 0.0, fov: 64, sx: 0.1, sy: -0.1, axis: 0.9, psx: 0.0, lead: 7 },
  { p: 0.748, s: -125.4, h: 5.0, z: 47, pitch: -0.4, roll: 0.0, fov: 62, sx: 0.12, sy: -0.1, axis: 0.92, psx: 0.0, lead: 9 },
  { p: 0.800, s: -127.0, h: 4.2, z: 13, pitch: -0.38, roll: 0.0, fov: 54, sx: 0.24, sy: -0.08, axis: 1, psx: 0.0, lead: 9 },
  { p: 0.860, s: -127.0, h: 2.9, z: -1.3, pitch: -0.55, roll: 0.0, fov: 50, sx: 0.36, sy: -0.06, axis: 1, psx: 0.55, lead: 2.2 },
  { p: 0.925, s: -127.0, h: 2.9, z: -1.3, pitch: -0.55, roll: 0.0, fov: 50, sx: 0.36, sy: -0.06, axis: 1, psx: 0.55, lead: 2.2 },
  // the close: back and up, your desk and the end of the line in one picture over the waitlist's card
  { p: 0.975, s: -126.5, h: 2.95, z: 3.2, pitch: -0.24, roll: 0.0, fov: 52, sx: 0.66, sy: -0.48, axis: 1, psx: 0.0, lead: 2.2 },
  { p: 1.000, s: -126.5, h: 2.95, z: 3.2, pitch: -0.24, roll: 0.0, fov: 52, sx: 0.66, sy: -0.48, axis: 1, psx: 0.0, lead: 2.2 },
];
// the track's centre line, on the same parameter as the camera path (so at q it runs under the camera at q): es, its
// s offset from the camera's path; eh, the height of its rail tops above the surface. It starts on the Support desk
// where the envelope waits on arrival (q 0.0246, the envelope's place at p 0) and lifts off it at the desk's edge.
const RAILS_ON_DESK = DESK + 0.055;
const TK = [
  { p: 0.000, es: SUPPORT - AISLE, eh: RAILS_ON_DESK },
  { p: 0.0246, es: SUPPORT - AISLE, eh: RAILS_ON_DESK },
  { p: 0.0268, es: SUPPORT - AISLE - 0.035, eh: RAILS_ON_DESK + 0.03 },
  { p: 0.031, es: 0.85, eh: 1.24 },
  { p: 0.038, es: 0.3, eh: 1.36 },
  { p: 0.050, es: 0.05, eh: 1.45 },
  { p: 0.090, es: 0.0, eh: 1.5 },
  { p: 0.190, es: 0.0, eh: 1.52 },
  { p: 0.212, es: 0.0, eh: 1.64 },
  { p: 0.240, es: 0.0, eh: 1.8 },
  { p: 0.290, es: 0.0, eh: 3.35 },
  { p: 0.350, es: 0.0, eh: 4.0 },
  { p: 0.405, es: 0.0, eh: 4.1 },
  { p: 0.455, es: 0.0, eh: 4.15 },
  { p: 0.500, es: 0.0, eh: 4.15 },
  { p: 0.540, es: 0.0, eh: 4.0 },
  { p: 0.590, es: 0.0, eh: 3.2 },
  { p: 0.606, es: 0.0, eh: 3.05 },
  { p: 0.632, es: 0.0, eh: 1.68 },
  { p: 0.668, es: 0.0, eh: 1.6 },
  { p: 0.705, es: 0.0, eh: 1.55 },
  { p: 0.748, es: 0.0, eh: 1.6 },
  { p: 0.800, es: 0.0, eh: 1.65 },
  { p: 1.000, es: 0.0, eh: 1.65 },
];
// on narrow screens the copy stacks above: the subject sits central and low; and through the ride the camera sits a
// little higher over the track and looks a little further down it, so the tall frame holds the track and the hall
// rather than the near rails and the vault's converging rows
const PHONE_SY = -0.2, PHONE_LIFT = 0.3, PHONE_PITCH = -0.1;
const sm = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const rideMask = (p) => sm(0.01, 0.05, p) * (1 - sm(0.76, 0.8, p));

// non-uniform Catmull-Rom (cubic Hermite with central-difference tangents), one channel at a time
function chan(name, p, K = KEYS){
  const n = K.length;
  if (p <= K[0].p) return K[0][name];
  if (p >= K[n - 1].p) return K[n - 1][name];
  let i = 0;
  while (i < n - 2 && p > K[i + 1].p) i++;
  const a = K[i], b = K[i + 1], h = b.p - a.p, t = (p - a.p) / h;
  const tan = (j) => {
    if (j <= 0 || j >= n - 1) return 0;
    const l = K[j - 1], r = K[j + 1];
    // a held key (two equal values either side) stays held: no overshoot past it
    if ((K[j][name] - l[name]) * (r[name] - K[j][name]) <= 0) return 0;
    return (r[name] - l[name]) / (r.p - l.p);
  };
  const m0 = tan(i) * h, m1 = tan(i + 1) * h;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[name] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b[name] + (t3 - t2) * m1;
}

export function pathPoint(p, out = new THREE.Vector3()){
  return hallPoint(chan('s', p), chan('h', p), chan('z', p), out);
}
// the track's centre line (the top of its rails) at path parameter q
export function trackPoint(q, out = new THREE.Vector3()){
  return hallPoint(chan('s', q) + chan('es', q, TK), chan('eh', q, TK), chan('z', q), out);
}

// arc length along a curve sampled on a grid of N steps of its parameter, and its inverse
const N = 2400;
function arcTable(point){
  const T = new Float64Array(N + 1), a = new THREE.Vector3(), b = new THREE.Vector3();
  point(0, a);
  for (let i = 1; i <= N; i++){ point(i / N, b); T[i] = T[i - 1] + a.distanceTo(b); a.copy(b); }
  return T;
}
const at = (T, p) => { const x = Math.min(Math.max(p, 0), 1) * N, i = Math.min(Math.floor(x), N - 1); return T[i] + (T[i + 1] - T[i]) * (x - i); };
function inv(T, L){
  if (L <= 0) return 0;
  if (L >= T[N]) return 1;
  let lo = 0, hi = N;
  while (hi - lo > 1){ const m = (lo + hi) >> 1; if (T[m] < L) lo = m; else hi = m; }
  return (lo + (L - T[lo]) / Math.max(T[hi] - T[lo], 1e-9)) / N;
}
const ARC = arcTable(pathPoint), TARC = arcTable(trackPoint);
export const PATH_LEN = ARC[N];
export const trackArc = (q) => at(TARC, q);
export const trackQ = (L) => inv(TARC, L);

// the track banks into its turns: its heading on the unrolled drum (s across, z along) turns at dpsi per metre, and
// the deck rolls toward the inside of the turn, smoothed over a few metres so it eases in and out
const NB = 1200, BANK = new Float32Array(NB + 1), BANK_K = 18, BANK_MAX = 0.45;
(() => {
  // heading on the unrolled drum at each step, and metres of track per step
  const psi = new Float32Array(NB + 1), dl = new Float32Array(NB + 1), raw = new Float32Array(NB + 1), e = 0.5 / NB;
  for (let i = 0; i <= NB; i++){
    const q = i / NB, q0 = Math.max(q - e, 0), q1 = Math.min(q + e, 1);
    const ds = chan('s', q1) + chan('es', q1, TK) - chan('s', q0) - chan('es', q0, TK), dz = chan('z', q1) - chan('z', q0);
    psi[i] = Math.atan2(ds, -dz);
    dl[i] = (trackArc(q1) - trackArc(q0)) / (NB * (q1 - q0));
  }
  for (let i = 1; i < NB; i++){
    let d = psi[i + 1] - psi[i - 1];
    d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
    raw[i] = dl[i] > 0.02 ? Math.max(-BANK_MAX, Math.min(BANK_MAX, BANK_K * d / (2 * dl[i]))) : 0;
  }
  // smoothed over ~12 m of track
  for (let i = 0; i <= NB; i++){
    let acc = 0, wsum = 0;
    for (let j = Math.max(0, i - 40); j <= Math.min(NB, i + 40); j++){
      const L = Math.abs(trackArc(j / NB) - trackArc(i / NB));
      if (L > 12) continue;
      const w = Math.cos(L / 12 * Math.PI / 2) ** 2;
      acc += raw[j] * w; wsum += w;
    }
    BANK[i] = wsum > 0 ? acc / wsum : 0;
  }
})();
export function bankAt(q){
  const x = Math.min(Math.max(q, 0), 1) * NB, i = Math.min(Math.floor(x), NB - 1);
  return BANK[i] + (BANK[i + 1] - BANK[i]) * (x - i);
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _f = new THREE.Vector3(), _u = new THREE.Vector3(),
  _r = new THREE.Vector3(), _t = new THREE.Vector3();
const AXIS = new THREE.Vector3(0, 0, -1);

// the track's frame at q: its point, direction (fwd), the deck's up (the drum's normal under it, banked) and its right
export function trackFrame(q, P, fwd, up, right){
  trackPoint(q, P);
  const e = 0.0015;
  trackPoint(Math.min(q + e, 1), _a); trackPoint(Math.max(q - e, 0), _b);
  fwd.copy(_a).sub(_b);
  if (fwd.lengthSq() < 1e-10) fwd.copy(AXIS); else fwd.normalize();
  const th = hallPhi(chan('s', q) + chan('es', q, TK), chan('z', q));
  up.set(-Math.sin(th), Math.cos(th), 0);
  up.addScaledVector(fwd, -up.dot(fwd)).normalize();
  up.applyAxisAngle(fwd, bankAt(q));
  right.crossVectors(fwd, up).normalize();
}

// the camera at p, plus pointer parallax (px, py in -1..1)
export function poseCamera(camera, p, ctx){
  const phone = ctx.aspect < 0.9, ride = phone ? rideMask(p) : 0;
  const s = chan('s', p), h = chan('h', p) + PHONE_LIFT * ride, z = chan('z', p);
  hallPoint(s, h, z, camera.position);
  const th = hallPhi(s, z);
  const U = _u.set(-Math.sin(th), Math.cos(th), 0);
  // direction of travel (numerically, over a short stretch), blended toward the hall's axis where the key asks
  const e = 0.004;
  pathPoint(Math.min(p + e, 1), _a); pathPoint(Math.max(p - e, 0), _b);
  const v = _a.sub(_b);
  const F = _f.copy(v.lengthSq() > 1e-6 ? v.normalize() : AXIS);
  F.lerp(AXIS, chan('axis', p)).normalize();
  // pitch about the camera's right axis, then the pointer's parallax
  const R = _r.crossVectors(F, U).normalize();
  const pitch = chan('pitch', p) + PHONE_PITCH * ride - ctx.py * 0.03;
  F.applyAxisAngle(R, pitch).applyAxisAngle(U, -ctx.px * 0.045).normalize();
  // the rider leans with the track under them (a touch ahead of it, as you brace into a turn)
  const lean = 0.75 * bankAt(Math.min(p + 0.006, 1));
  // rail rattle at speed: a knock each time the car crosses a sleeper (so its beat quickens with the ride) and a
  // little sway, a few millimetres and a fraction of a degree at most
  const rt = ctx.rattle || 0;
  let knock = 0;
  if (rt > 0.01){
    const ph = trackArc(p) / TIE_PITCH;
    knock = rt * (Math.exp(-7 * (ph - Math.floor(ph))) - 0.14);
    camera.position.addScaledVector(U, 0.007 * knock);
  }
  const sway = rt * 0.004 * Math.sin(ctx.time * 23.0 + 1.7 * Math.sin(ctx.time * 9.0));
  const up = _t.copy(U).applyAxisAngle(F, chan('roll', p) + lean + 0.012 * Math.sin(ctx.time * 0.7) + sway);
  camera.up.copy(up);
  camera.lookAt(_a.copy(camera.position).add(F));

  // and the lens opens a little with speed (ctx.kick, 0..1 from speed.js), the way a ride's rush widens the eye
  let fov = chan('fov', p) + 7 * (ctx.kick || 0);
  if (ctx.aspect < 1.25){
    const k = Math.min(Math.pow(1.25 / ctx.aspect, phone ? 0.5 : 0.62), 2.0);
    fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * k));
  }
  camera.fov = Math.min(fov, 110);
  camera.aspect = ctx.aspect;
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8] = -chan(phone ? 'psx' : 'sx', p);
  // on phones the close's form covers the lower half: there the desk rides up above it
  const psy = PHONE_SY + 1.2 * Math.min(Math.max((p - 0.93) / 0.05, 0), 1);
  camera.projectionMatrix.elements[9] = -(chan('sy', p) + (phone ? psy : 0));
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
}

// where on the track the envelope rides at p: `lead` metres ahead of the camera along its path
export const envelopeQ = (p) => inv(ARC, at(ARC, p) + chan('lead', p));
// it sits on the rails: a little above them in flight (it leans back toward the camera), just on them at rest; over
// the top of the vault it floats a hand's width off them, the moment of airtime before the drop
const RIDE = 0.15, REST = 0.06, AIR = 0.16, AIR_AT = 0.488;
const _P = new THREE.Vector3(), _F = new THREE.Vector3(), _U = new THREE.Vector3(), _R = new THREE.Vector3();
export function envelopeAt(p, out = new THREE.Vector3()){
  trackFrame(envelopeQ(p), out, _F, _U, _R);
  const k = Math.min(Math.max(p / 0.03, 0), 1);
  const air = AIR * Math.exp(-(((p - AIR_AT) / 0.022) ** 2));
  return out.addScaledVector(_U, REST + (RIDE - REST) * k * k * (3 - 2 * k) + air);
}
// the envelope's frame there: the track's direction and the deck's (banked) up
export function envelopeFrame(p, fwd, up){
  trackFrame(envelopeQ(p), _P, fwd, up, _R);
}

// the track runs from the Support desk (where the envelope waits on arrival) to a buffer stop just short of your
// desk, so the ride's end is in the picture with your desk at the close
const TRACK_END_Z = 0.1;
const bisect = (f, a, b) => { for (let i = 0; i < 50; i++){ const m = 0.5 * (a + b); if (f(m)) b = m; else a = m; } return 0.5 * (a + b); };
const TRACK_END_Q = bisect((q) => chan('z', q) <= TRACK_END_Z, 0.8, 0.86);
export const TRACK_Q = [envelopeQ(0), TRACK_END_Q];
// the envelope reaches the buffer stop, and hops off it down onto your desk
const LAND0 = bisect((p) => envelopeQ(p) >= TRACK_END_Q, 0.78, 0.86);

// timeline marks other modules key on
export const MARK = {
  fan: 0.712,        // the envelope strikes Books and fans into three streams
  land: [LAND0, Math.min(LAND0 + 0.018, 0.858)],   // the envelope steps off the end of the track down onto your desk
  desk: 0.89,        // the camera's place over your desk (the yes)
};
