// The side supports of a department card: at each end, a square of card glued half to the card and half to the
// floor, scored on its diagonal. Standing, it is a flat square between card and floor; as the card folds forward
// the square folds on its score and its corner pops out sideways, until it lies flat beside the card. The two
// halves are rigid, so the motion is the real mechanism of a pop-up's V-fold. Rebuilt every frame from the angle.
import * as THREE from 'three';

// each half is drawn as a quad with one corner doubled, so all three of its edges carry the ink outline
const EUV = [0, 0, 1, 0, 1, 1, 0, 1];

export function gussetGeometry(uv) {
  const g = new THREE.BufferGeometry();
  const n = 4 * 4;   // two ends, two halves, four corners
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => uv).flat(), 2));
  g.setAttribute('eUv', new THREE.Float32BufferAttribute(Array.from({ length: 4 }, () => EUV).flat(), 2));
  const idx = [];
  for (let q = 0; q < 4; q++) idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
  g.setIndex(idx);
  return g;
}

const H = new THREE.Vector3(), F = new THREE.Vector3(), C = new THREE.Vector3(), K = new THREE.Vector3();
const a = new THREE.Vector3(), b = new THREE.Vector3(), nn = new THREE.Vector3();

function quad(pos, nor, q, p0, p1, p2) {
  a.subVectors(p1, p0); b.subVectors(p2, p0); nn.crossVectors(a, b).normalize();
  [p0, p1, p2, p0].forEach((p, i) => {
    pos.setXYZ(q * 4 + i, p.x, p.y, p.z);
    nor.setXYZ(q * 4 + i, nn.x, nn.y, nn.z);
  });
}

// pose both supports: card foot centre (cx, y, cz), card half-width hw, card angle th (0 folded forward, pi/2 up),
// square side L, floor height fy
export function poseGussets(geo, { cx, y, cz, hw, th, L, fy }) {
  const pos = geo.getAttribute('position'), nor = geo.getAttribute('normal');
  const t = Math.min(th, Math.PI / 2), c = Math.cos(t);
  const al = L / (1 + c), be = L * Math.sqrt(Math.max(0, 2 * c / (1 + c)));
  [-1, 1].forEach((s, e) => {
    const x = cx + s * hw;
    H.set(x, y, cz);
    F.set(x, fy, cz + L);
    K.set(x, y + L * Math.sin(th), cz + L * Math.cos(th));
    C.set(x + s * be, y + al * Math.sin(t), cz + al * (1 + c));
    C.y = Math.max(C.y, fy);
    quad(pos, nor, e * 2, H, F, C);
    quad(pos, nor, e * 2 + 1, H, C, K);
  });
  pos.needsUpdate = nor.needsUpdate = true;
  geo.computeBoundingSphere();
}
