// Every pop-up on the sheet in one instanced mesh. A pop-up stands by shearing, the way a pop-up book's parallel folds
// do: its walls turn rigidly on their foot while its top stays level and rises, so at 0 it lies flat on the paper and
// past 90 degrees it leans back a touch before it settles. Each pop-up has its own spring; inside a department it is
// linked to the department card (lids.js), so lifting the card stands the department up.
import * as THREE from 'three';
import { Spring } from './spring.js';
import { unitCard } from './slab.js';
import { inkMaterial, partsDepthMaterial } from './ink-material.js';
import { layoutCity } from './city-layout.js';
import { T } from './layout.js';

const Y0 = T / 2 + 0.0006;
const HIDE = 0.035;   // a pop-up this flat is part of the print: it is not drawn

export function buildCity(sheet, lite) {
  const items = layoutCity(lite);
  const count = items.reduce((a, it) => a + it.parts.length, 0);
  const geo = unitCard();
  const style = new Float32Array(count * 4);
  const mesh = new THREE.InstancedMesh(geo, inkMaterial({ parts: true }), count);
  mesh.customDepthMaterial = partsDepthMaterial();
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const col = new THREE.Color(), e = new THREE.Euler(), q = new THREE.Quaternion();
  let i = 0;
  for (const it of items) {
    it.first = i;
    it.local = it.parts.map((p) => {
      style.set(p.st, i * 4);
      mesh.setColorAt(i, col.set(p.c));
      i++;
      q.setFromEuler(e.set(0, p.yaw, 0));
      return new THREE.Matrix4().compose(new THREE.Vector3(...p.p), q, new THREE.Vector3(...p.s));
    });
    it.spring = it.tall
      ? new Spring(0, { omega: 6.4 + ((it.first * 7919) % 100) / 60, zeta: 0.22, lo: 0, hi: 2.3, bounce: 0.2 })
      : new Spring(0, { omega: 8 + ((it.first * 7919) % 100) / 30, zeta: 0.36, lo: 0, hi: 2.3, bounce: 0.2 });
    it.active = true;
  }
  geo.setAttribute('aStyle', new THREE.InstancedBufferAttribute(style, 4));

  const M = new THREE.Matrix4(), S = new THREE.Matrix4(), W = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const pos = new THREE.Vector3();

  // where an item stands now, from its panel's current bounds (desks re-space across the row)
  function place(it) {
    const [x0, z0, x1, z1] = sheet.bounds(it.c, it.r);
    const z = z0 + it.nz * (z1 - z0);
    if (!it.row) return pos.set(x0 + it.nx * (x1 - x0), Y0, z);
    const { from, to, k, max, pitch } = it.row;
    const a = x0 + from * (x1 - x0), b = x0 + to * (x1 - x0);
    const n = Math.max(1, Math.min(max, Math.floor((b - a) / pitch)));
    it.active = k < n;
    const kk = Math.min(k, n - 1);
    return pos.set(a + (b - a) * (kk + 0.5) / n, Y0, z);
  }

  return {
    mesh, items,
    // target(it) -> the angle it should stand at (radians)
    update(dt, target, still) {
      for (const it of items) {
        const node = sheet.cell(it.c, it.r).node;
        place(it);
        const sp = it.spring;
        sp.target = it.active ? target(it) : 0;
        const phi = still ? sp.snap() : sp.step(dt);
        if (phi < HIDE) {
          for (let k = 0; k < it.local.length; k++) mesh.setMatrixAt(it.first + k, zero);
          continue;
        }
        S.set(1, 0, 0, 0, 0, Math.sin(phi), 0, 0, 0, Math.cos(phi), 1, 0, 0, 0, 0, 1);
        W.makeRotationY(it.yaw).setPosition(pos);
        M.multiplyMatrices(node.matrixWorld, W).multiply(S);
        for (let k = 0; k < it.local.length; k++) {
          W.multiplyMatrices(M, it.local[k]);
          mesh.setMatrixAt(it.first + k, W);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    // how far up the tallest-standing pop-up is (0 flat … 1 standing)
    standing() { let m = 0; for (const it of items) m = Math.max(m, it.spring.x / (Math.PI / 2)); return m; },
  };
}
