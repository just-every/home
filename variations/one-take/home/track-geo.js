// The track's geometry, built once: two rails, a spine under them, a sleeper every TIE m, a support post down to the
// drum wherever the track crosses the gap between two rows of desks and the post stands clear of everything
// (solids.js), a buffer stop at each end. Every vertex carries the axis of the piece it belongs to (aCtr) and the
// piece's thickness (aW), so the vertex stage can hold thin pieces at a pixel or more far away (track.js); aArc is
// its distance along the track, aUp the deck's up there (for shading), uv runs across each face (ink edges).
import * as THREE from 'three';
import { W, drumPoint, phiOf, sOf } from './world.js';
import { trackFrame, trackArc, trackQ, TRACK_Q, TIE_PITCH } from './flight.js';
import { clearance } from './solids.js';

export const GAUGE = 0.2, RAIL = [0.042, 0.05], TIE = TIE_PITCH, TIE_HW = 0.28, TIE_W = 0.034, TIE_T = 0.036, SPINE = 0.036;
export const BOLT_R = 0.011;   // a bolt head's radius on a sleeper's top
const STEP = 0.3;   // m between rail samples
const PRE = 0.5;    // m of rail behind the envelope where it waits on the Support desk
export const KIND = { rail: 0, tie: 1, spine: 2, post: 3, foot: 4, stop: 5, tieEnd: 6 };

function maker(){
  const a = { position: [], normal: [], uv: [], aCtr: [], aW: [], aKind: [], aArc: [], aUp: [] }, idx = [];
  let n = 0;
  const v = (p, nr, u, ctr, w, kind, arc, up) => {
    a.position.push(p.x, p.y, p.z); a.normal.push(nr.x, nr.y, nr.z); a.uv.push(u[0], u[1]);
    a.aCtr.push(ctr.x, ctr.y, ctr.z); a.aW.push(w); a.aKind.push(kind); a.aArc.push(arc); a.aUp.push(up.x, up.y, up.z);
    return n++;
  };
  return {
    // a quad p0..p3 (counter-clockwise seen from nr), uv across it; ctr: per-corner axis points
    quad(p, nr, ctr, w, kind, arc, up, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]]){
      const i = p.map((q, j) => v(q, nr, uvs[j], ctr[j], w, kind, arc[j] ?? arc, up));
      idx.push(i[0], i[1], i[2], i[0], i[2], i[3]);
    },
    geometry(){
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(a.position, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(a.normal, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(a.uv, 2));
      g.setAttribute('aCtr', new THREE.Float32BufferAttribute(a.aCtr, 3));
      g.setAttribute('aW', new THREE.Float32BufferAttribute(a.aW, 1));
      g.setAttribute('aKind', new THREE.Float32BufferAttribute(a.aKind, 1));
      g.setAttribute('aArc', new THREE.Float32BufferAttribute(a.aArc, 1));
      g.setAttribute('aUp', new THREE.Float32BufferAttribute(a.aUp, 3));
      g.setIndex(idx);
      return g;
    },
  };
}

// a box from its centre and three half-axes (vectors), every face with its own uv square; kinds: per face (the
// faces along +-ax, +-ay, +-az, in that order), else all `kind`
function box(m, c, ax, ay, az, w, kind, arc, up, kinds = null){
  const faces = [[ax, ay, az], [ax.clone().negate(), az, ay], [ay, az, ax], [ay.clone().negate(), ax, az], [az, ax, ay], [az.clone().negate(), ay, ax]];
  faces.forEach(([n, u, t], i) => {
    const fc = c.clone().add(n);
    const p = [fc.clone().sub(u).sub(t), fc.clone().add(u).sub(t), fc.clone().add(u).add(t), fc.clone().sub(u).add(t)];
    m.quad(p, n.clone().normalize(), [c, c, c, c], w, kinds ? kinds[i] : kind, arc, up);
  });
}

// a beam swept along the samples: offset (across, up) from the centre line in each sample's frame, half sizes (hx, hy)
function sweep(m, S, off, hx, hy, kind){
  for (let i = 0; i + 1 < S.length; i++){
    const A = S[i], B = S[i + 1];
    const ca = A.P.clone().addScaledVector(A.R, off[0]).addScaledVector(A.U, off[1]);
    const cb = B.P.clone().addScaledVector(B.R, off[0]).addScaledVector(B.U, off[1]);
    const side = (F, sx, sy) => F === A ? ca.clone().addScaledVector(A.R, sx * hx).addScaledVector(A.U, sy * hy)
      : cb.clone().addScaledVector(B.R, sx * hx).addScaledVector(B.U, sy * hy);
    // four faces: top, right, bottom, left; uv.x across the face, uv.y the arc (no ink edge along it)
    const faces = [[[-1, 1], [1, 1], A.U], [[1, 1], [1, -1], A.R], [[1, -1], [-1, -1], A.U.clone().negate()], [[-1, -1], [-1, 1], A.R.clone().negate()]];
    for (const [c0, c1, n] of faces){
      const p = [side(A, ...c0), side(A, ...c1), side(B, ...c1), side(B, ...c0)];
      m.quad(p, n, [ca, ca, cb, cb], 2 * Math.min(hx, hy), kind, [A.L, A.L, B.L, B.L], A.U, [[0, A.L], [1, A.L], [1, B.L], [0, B.L]]);
    }
  }
}

const TIE_KINDS = [KIND.tieEnd, KIND.tieEnd, KIND.tie, KIND.tie, KIND.tie, KIND.tie];

export function buildTrackGeometry(){
  const m = maker();
  const L0 = trackArc(TRACK_Q[0]) - PRE, L1 = trackArc(TRACK_Q[1]), len = L1 - L0;
  const S = [];
  for (let L = 0; L <= len + 1e-6; L += Math.min(STEP, len - L || STEP)){
    const f = { P: new THREE.Vector3(), F: new THREE.Vector3(), U: new THREE.Vector3(), R: new THREE.Vector3(), L };
    trackFrame(trackQ(L0 + L), f.P, f.F, f.U, f.R);
    S.push(f);
    if (L >= len) break;
  }
  const frameAt = (L) => {
    const f = { P: new THREE.Vector3(), F: new THREE.Vector3(), U: new THREE.Vector3(), R: new THREE.Vector3(), L };
    trackFrame(trackQ(L0 + L), f.P, f.F, f.U, f.R);
    return f;
  };
  // the rails (their tops are the track's line) and the spine under the sleepers; the first metre lies on the
  // Support desk, so the spine starts where it clears the desk
  for (const sg of [-1, 1]) sweep(m, S, [sg * GAUGE, -RAIL[1] / 2], RAIL[0] / 2, RAIL[1] / 2, KIND.rail);
  const spineY = -RAIL[1] - TIE_T - SPINE;
  sweep(m, S.filter((f) => f.L > PRE + 1.6), [0, spineY], SPINE, SPINE, KIND.spine);
  // sleepers
  const tieY = -RAIL[1] - TIE_T / 2;
  for (let L = PRE + 0.35; L < len - 0.2; L += TIE){
    const f = frameAt(L);
    const c = f.P.clone().addScaledVector(f.U, tieY);
    if (clearance(c.clone().addScaledVector(f.U, -TIE_T)) < 0.01) continue;   // never sunk into the desk it starts on
    box(m, c, f.R.clone().multiplyScalar(TIE_HW), f.U.clone().multiplyScalar(TIE_T / 2), f.F.clone().multiplyScalar(TIE_W), TIE_T, KIND.tie, L, f.U, TIE_KINDS);
  }
  // supports: where the track crosses the gap between two rows, a post straight down the drum's normal to a foot
  const posts = [];
  let lastL = -1e9, lastGap = null;
  const Q = new THREE.Vector3(), foot = new THREE.Vector3();
  for (let L = PRE + 2; L < len - 1; L += 0.05){
    const f = frameAt(L);
    const gap = Math.floor((W.Z0 - f.P.z) / W.SPZ - 0.5);
    const crossed = lastGap !== null && gap !== lastGap;
    lastGap = gap;
    if (!crossed || L - lastL < 2.6) continue;
    const s = sOf(f.P.x, f.P.y), th = phiOf(s);
    const N = new THREE.Vector3(-Math.sin(th), Math.cos(th), 0);
    drumPoint(s, 0, f.P.z, foot);
    const top = f.P.clone().addScaledVector(f.U, spineY - SPINE);
    const h = top.clone().sub(foot).dot(N);
    if (h < 0.45) continue;
    let ok = true;
    for (let t = 0.02; t <= h - 0.05 && ok; t += 0.05) if (clearance(Q.copy(foot).addScaledVector(N, t)) < 0.06) ok = false;
    if (!ok) continue;
    lastL = L;
    posts.push(L);
    const T = new THREE.Vector3().crossVectors(N, f.R).normalize(), Rr = new THREE.Vector3().crossVectors(T, N).normalize();
    const mid = foot.clone().addScaledVector(N, h / 2);
    box(m, mid, Rr.clone().multiplyScalar(0.038), N.clone().multiplyScalar(h / 2), T.clone().multiplyScalar(0.038), 0.076, KIND.post, L, N);
    // the foot plate, and a saddle under the spine
    box(m, foot.clone().addScaledVector(N, 0.014), Rr.clone().multiplyScalar(0.16), N.clone().multiplyScalar(0.014), T.clone().multiplyScalar(0.16), 0.028, KIND.foot, L, N);
    box(m, top.clone().addScaledVector(N, -0.012), Rr.clone().multiplyScalar(0.07), N.clone().multiplyScalar(0.014), T.clone().multiplyScalar(0.05), 0.028, KIND.foot, L, N);
  }
  // a buffer stop at the end of the line, where the envelope steps off onto your desk
  {
    // a striped timber beam across the last of the rails, sat on them
    const L = len - 0.08, f = frameAt(L);
    const c = f.P.clone().addScaledVector(f.U, 0.075);
    box(m, c, f.R.clone().multiplyScalar(GAUGE + 0.07), f.U.clone().multiplyScalar(0.075), f.F.clone().multiplyScalar(0.06), 0.12, KIND.stop, L, f.U);
  }
  return { geometry: m.geometry(), length: len, start: L0, posts };
}
