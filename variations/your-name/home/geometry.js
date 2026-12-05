// Primitive builders for desks, lamps, sheets and logo feet.
import * as THREE from 'three';

export function builder(){
  return { pos: [], nrm: [], uv: [], idx: [] };
}

function vert(g, p, n, uv = [0, 0]){
  g.pos.push(p[0], p[1], p[2]);
  g.nrm.push(n[0], n[1], n[2]);
  g.uv.push(uv[0], uv[1]);
  return g.pos.length / 3 - 1;
}

// CCW quad: corners ordered (-u-v), (+u-v), (+u+v), (-u+v) with u x v = n
function quad(g, c, u, v, n){
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const base = g.pos.length / 3;
  for (const [a, b] of corners){
    const p = [c[0] + a * u[0] + b * v[0], c[1] + a * u[1] + b * v[1], c[2] + a * u[2] + b * v[2]];
    vert(g, p, n, [(a + 1) / 2, (b + 1) / 2]);
  }
  g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

// axis-aligned box from centre and half sizes; skip = set of face names to omit
export function box(g, cx, cy, cz, hx, hy, hz, skip = []){
  const F = [
    ['px', [1, 0, 0], [0, hy, 0], [0, 0, hz], [cx + hx, cy, cz]],
    ['nx', [-1, 0, 0], [0, 0, hz], [0, hy, 0], [cx - hx, cy, cz]],
    ['py', [0, 1, 0], [0, 0, hz], [hx, 0, 0], [cx, cy + hy, cz]],
    ['ny', [0, -1, 0], [hx, 0, 0], [0, 0, hz], [cx, cy - hy, cz]],
    ['pz', [0, 0, 1], [hx, 0, 0], [0, hy, 0], [cx, cy, cz + hz]],
    ['nz', [0, 0, -1], [0, hy, 0], [hx, 0, 0], [cx, cy, cz - hz]],
  ];
  for (const [name, n, u, v, c] of F){
    if (skip.includes(name)) continue;
    quad(g, c, u, v, n);
  }
}

// upright cylinder with smooth sides and a top cap
export function cylinder(g, cx, y0, cz, r, h, seg = 14){
  const base = g.pos.length / 3;
  for (let i = 0; i <= seg; i++){
    const a = (i / seg) * Math.PI * 2;
    const n = [Math.cos(a), 0, Math.sin(a)];
    const x = cx + r * n[0], z = cz + r * n[2];
    vert(g, [x, y0, z], n, [0.5, 0]);
    vert(g, [x, y0 + h, z], n, [0.5, 1]);
  }
  for (let i = 0; i < seg; i++){
    const b0 = base + i * 2, t0 = b0 + 1, b1 = b0 + 2, t1 = b0 + 3;
    g.idx.push(b0, t0, t1, b0, t1, b1);
  }
  const c = vert(g, [cx, y0 + h, cz], [0, 1, 0], [0.5, 0.5]);
  const ring = [];
  for (let i = 0; i <= seg; i++){
    const a = (i / seg) * Math.PI * 2;
    const p = [cx + r * Math.cos(a), y0 + h, cz + r * Math.sin(a)];
    ring.push(vert(g, p, [0, 1, 0], [0.5, 0.5]));
  }
  for (let i = 0; i < seg; i++) g.idx.push(c, ring[i + 1], ring[i]);
}

export function toGeometry(g, instanced = false){
  const geo = instanced ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
  geo.setIndex(g.idx);
  return geo;
}

// a sheet of paper lying flat: u across (x), v from near edge (+z) to far edge (-z).
// ext runs the quad past the far edge (v up to 1 + ext), for a tab that stands proud of the sheet
export function sheet(g, w, d, ext = 0){
  const base = g.pos.length / 3;
  const zf = -d / 2 - ext * d;
  const P = [[-w / 2, 0, d / 2, 0, 0], [w / 2, 0, d / 2, 1, 0], [w / 2, 0, zf, 1, 1 + ext], [-w / 2, 0, zf, 0, 1 + ext]];
  for (const [x, y, z, u, v] of P) vert(g, [x, y, z], [0, 1, 0], [u, v]);
  g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}
