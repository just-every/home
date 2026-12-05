// Primitive builders for desks, lamps and sheets.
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

// upright truncated cone (radius r0 at y0, r1 at y0 + h) with smooth sides, a top cap and, if asked, a bottom cap.
// Side uv.y runs 0..1 bottom to top, so the fragment shader can rule its rims
export function frustum(g, cx, y0, cz, r0, r1, h, seg = 18, bottom = false){
  const base = g.pos.length / 3;
  const sl = (r0 - r1) / h;   // the side's slope gives its normal a little lift
  const nl = Math.hypot(1, sl);
  for (let i = 0; i <= seg; i++){
    const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const n = [c / nl, sl / nl, s / nl];
    vert(g, [cx + r0 * c, y0, cz + r0 * s], n, [i / seg, 0]);
    vert(g, [cx + r1 * c, y0 + h, cz + r1 * s], n, [i / seg, 1]);
  }
  for (let i = 0; i < seg; i++){
    const b0 = base + i * 2, t0 = b0 + 1, b1 = b0 + 2, t1 = b0 + 3;
    g.idx.push(b0, t0, t1, b0, t1, b1);
  }
  const cap = (y, r, up) => {
    const c = vert(g, [cx, y, cz], [0, up ? 1 : -1, 0], [0.5, 0.5]);
    const ring = [];
    for (let i = 0; i <= seg; i++){
      const a = (i / seg) * Math.PI * 2;
      ring.push(vert(g, [cx + r * Math.cos(a), y, cz + r * Math.sin(a)], [0, up ? 1 : -1, 0], [0.5, 0.5]));
    }
    for (let i = 0; i < seg; i++) g.idx.push(...(up ? [c, ring[i + 1], ring[i]] : [c, ring[i], ring[i + 1]]));
  };
  cap(y0 + h, r1, true);
  if (bottom) cap(y0, r0, false);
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
