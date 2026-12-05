// The work running inside each department: small cards in the department's colour hopping from desk to desk while its
// card stands open. Under a folded card nothing moves; lift it and the work is already going.
import * as THREE from 'three';
import { unitCard } from './slab.js';
import { inkMaterial } from './ink-material.js';
import { DISTRICT_NAMES, GRID, tone, T } from './layout.js';

const HOP = 0.62;   // seconds a hop

export function createWork(sheet, lids, lite) {
  const per = lite ? 3 : 6;
  const n = DISTRICT_NAMES.length * per;
  const geo = unitCard();
  geo.setAttribute('aStyle', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
  const mesh = new THREE.InstancedMesh(geo, inkMaterial({ parts: true }), n);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const col = new THREE.Color();
  const lanes = DISTRICT_NAMES.map((name, i) => {
    const r = GRID.findIndex((row) => row.includes(name)), c = GRID[r].indexOf(name);
    for (let k = 0; k < per; k++) mesh.setColorAt(i * per + k, col.set(tone(name, k % 2 ? -0.3 : -0.15)));
    return { i, c, r };
  });
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(0.05, 0.005, 0.036), p = new THREE.Vector3();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0), up = new THREE.Vector3(0, 1, 0);

  // the stops a card visits: across the department's floor in a loop (front row, then back)
  function stop(lane, j) {
    const [x0, z0, x1, z1] = sheet.bounds(lane.c, lane.r);
    const k = ((j % 8) + 8) % 8;
    const nx = k < 4 ? 0.16 + k * 0.22 : 0.82 - (k - 4) * 0.22;
    const nz = k < 4 ? 0.48 : 0.74;
    return [x0 + nx * (x1 - x0), z0 + nz * (z1 - z0)];
  }

  return {
    mesh,
    update(dt, now, still) {
      const time = still ? 0 : now / 1000;
      for (const lane of lanes) {
        const node = sheet.cell(lane.c, lane.r).node;
        const up_ = lids.angle(lane.i) > 1.25;
        for (let k = 0; k < per; k++) {
          const idx = lane.i * per + k;
          if (!up_) { mesh.setMatrixAt(idx, zero); continue; }
          const f = time / HOP + k * (8 / per) + lane.i * 0.37;
          const j = Math.floor(f), u = f - j;
          const [ax, az] = stop(lane, j), [bx, bz] = stop(lane, j + 1);
          const e = u * u * (3 - 2 * u);
          p.set(ax + (bx - ax) * e, T / 2 + 0.085 + Math.sin(Math.PI * u) * 0.09, az + (bz - az) * e);
          q.setFromAxisAngle(up, Math.atan2(bx - ax, bz - az) + Math.sin(Math.PI * u) * 0.3);
          M.compose(p, q, s);
          mesh.setMatrixAt(idx, M.premultiply(node.matrixWorld));
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
