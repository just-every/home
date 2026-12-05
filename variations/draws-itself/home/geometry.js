// Primitive builders for the desks' faces.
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

export function toGeometry(g, instanced = false){
  const geo = instanced ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
  geo.setIndex(g.idx);
  return geo;
}
