// The company's sheet as a paper plane: the whole unfolded sheet is cut (in thought) along its real folds into flat
// pieces, and each piece is carried by the folds it sits behind: the two nose corners fold in to the centre line, the
// sheet folds in half along it, and the wings fold back out. Every piece stays rigid, so the creases stay sharp.
import * as THREE from 'three';
import { XS0, ZS0 } from './layout.js';

export const LW = XS0[4] - XS0[0], LH = ZS0[3] - ZS0[0];   // the whole sheet, nose at +x
const HX = LW / 2, HZ = LH / 2, KEEL = LH * 0.11, EPS = 0.012;

// pieces of the +z half in paper coordinates (x, z); corner: folded at the nose; wing: outside the keel
const HALF = [
  { pts: [[-HX, 0], [HX, 0], [HX - KEEL, KEEL], [-HX, KEEL]], corner: false, wing: false },
  { pts: [[-HX, KEEL], [HX - KEEL, KEEL], [HX - HZ, HZ], [-HX, HZ]], corner: false, wing: true },
  { pts: [[HX, 0], [HX, HZ], [HX - KEEL, HZ], [HX - KEEL, KEEL]], corner: true, wing: false },
  { pts: [[HX - KEEL, KEEL], [HX - KEEL, HZ], [HX - HZ, HZ]], corner: true, wing: true },
];

function polygon(pts, flip) {
  const pos = [], uv = [], idx = [];
  pts.forEach(([x, z]) => {
    const zz = flip ? -z : z;
    pos.push(x, 0, zz);
    uv.push((x + HX) / LW, (HZ - zz) / LH);
  });
  for (let i = 1; i < pts.length - 1; i++) flip ? idx.push(0, i, i + 1) : idx.push(0, i + 1, i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.setAttribute('eUv', new THREE.Float32BufferAttribute(new Array(pts.length * 2).fill(0.5), 2));
  return g;
}

// rotation by a about the axis through point p with direction d
function about(p, d, a, out) {
  const r = new THREE.Matrix4().makeRotationAxis(d, a);
  return out.makeTranslation(p.x, p.y, p.z).multiply(r).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
}

export function buildPlane(front, back, ink) {
  const group = new THREE.Group();
  const pieces = [];
  for (const flip of [false, true]) {
    for (const h of HALF) {
      const geo = polygon(h.pts, flip);
      const a = new THREE.Mesh(geo, front), b = new THREE.Mesh(geo, back);
      const pts = h.pts.map(([x, z]) => new THREE.Vector3(x, 0.0005, flip ? -z : z));
      const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), ink);
      for (const o of [a, b, line]) { o.matrixAutoUpdate = false; group.add(o); }
      a.castShadow = b.castShadow = true;
      pieces.push({ ...h, flip, objs: [a, b, line] });
    }
  }
  const mC = new THREE.Matrix4(), mW = new THREE.Matrix4(), mH = new THREE.Matrix4(), m = new THREE.Matrix4();
  const P = new THREE.Vector3(), D = new THREE.Vector3();
  return {
    group,
    // corner: 0..1 nose corners folded in; half: 0..1 folded in half; wing: 0..1 wings back out
    set(corner, half, wing) {
      for (const pc of pieces) {
        const s = pc.flip ? -1 : 1;
        m.identity();
        // the halves rise to a V about the centre line, keel at the bottom
        about(P.set(0, 0, 0), D.set(1, 0, 0), -s * half * 1.32, mH);
        m.multiply(mH);
        if (pc.wing) { about(P.set(0, 0, s * KEEL), D.set(1, 0, 0), s * wing * 1.2, mW); m.multiply(mW); }
        if (pc.corner) {
          // the fold line x + |z| = HX, raised a hair so the folded corner lies on the sheet
          about(P.set(HX, EPS / 2, 0), D.set(-1, 0, s).normalize(), s * corner * Math.PI, mC);
          m.multiply(mC);
        }
        for (const o of pc.objs) o.matrix.copy(m);
      }
    },
  };
}
