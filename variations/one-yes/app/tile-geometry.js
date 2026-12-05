// The tile as an object: a card with rounded corners and a soft bevel round its edge, its face printed inside the
// bevel. Near tiles use the full card; far ones a plain slab with the same proportions (their corners are a pixel).
// UVs run 0..1 over the flat printed face, so the atlas paints the face edge to edge.
import * as THREE from 'three';
import { TILE } from './config.js';

const { W, H, T, R, B } = TILE;

function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// uv over the printed face (the shape before the bevel grows it); bevel and sides clamp to its edge
function faceUv(g, fw, fh) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = Math.min(1, Math.max(0, p.getX(i) / fw + 0.5));
    uv[i * 2 + 1] = Math.min(1, Math.max(0, p.getY(i) / fh + 0.5));
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export function makeCardGeometry({ curve = 5, bevel = 2 } = {}) {
  const fw = W - 2 * B, fh = H - 2 * B, depth = T - 2 * B;
  const g = new THREE.ExtrudeGeometry(roundedRect(fw, fh, R - B), {
    depth, bevelEnabled: true, bevelThickness: B, bevelSize: B, bevelSegments: bevel, curveSegments: curve,
  });
  g.translate(0, 0, -depth / 2);
  faceUv(g, fw, fh);
  g.translate(0, H / 2, 0);
  g.computeVertexNormals();
  return g;
}

export function makeSlabGeometry() {
  const g = new THREE.BoxGeometry(W, H, T);
  faceUv(g, W - 2 * B, H - 2 * B);
  g.translate(0, H / 2, 0);
  return g;
}
