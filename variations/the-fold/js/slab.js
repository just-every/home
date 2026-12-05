// Card geometry: a box given by its bounds, with every face carrying its own 0..1 coordinates (eUv, which the ink
// material turns into the drawn outline) and a uv from a callback, so a print can be laid across the top face of a
// panel while its cut edges stay plain card.
import * as THREE from 'three';

// faces: name, normal, and the corner order (u along a, v along b)
const FACES = [
  ['top', [0, 1, 0]], ['bottom', [0, -1, 0]],
  ['front', [0, 0, 1]], ['back', [0, 0, -1]],
  ['right', [1, 0, 0]], ['left', [-1, 0, 0]],
];

function corners(name, [x0, y0, z0, x1, y1, z1]) {
  switch (name) {
    // each: four points in (u,v) = (0,0) (1,0) (1,1) (0,1) order, wound counter-clockwise seen from outside
    case 'top': return [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]];
    case 'bottom': return [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]];
    case 'front': return [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    case 'back': return [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]];
    case 'right': return [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]];
    default: return [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]];
  }
}

// uvOf(face, u, v, point) -> [u, v]; default: the face's own coordinates
export function slab(bounds, uvOf = (f, u, v) => [u, v]) {
  const pos = [], nor = [], uv = [], euv = [], idx = [];
  for (const [name, n] of FACES) {
    const c = corners(name, bounds), base = pos.length / 3;
    const q = [[0, 0], [1, 0], [1, 1], [0, 1]];
    c.forEach((p, i) => {
      pos.push(...p); nor.push(...n); euv.push(...q[i]);
      uv.push(...uvOf(name, q[i][0], q[i][1], p));
    });
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('eUv', new THREE.Float32BufferAttribute(euv, 2));
  g.setIndex(idx);
  return g;
}

// the unit card every pop-up part is instanced from: x, z in [-0.5, 0.5], y in [0, 1]
export function unitCard() {
  return slab([-0.5, 0, -0.5, 0.5, 1, 0.5]);
}
