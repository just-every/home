// The department cards. Each stands at the back of its department, hinged on its foot like a pop-up tab, held by a
// scored square support at each end (gussets.js) and leaning back a little when it is up. Folded forward it lies over the
// department like a page, its name on top, and everything under it lies flat; lifted, the department stands up with
// it (the pop-ups are linked to the card's angle). The visitor lifts them: hover raises a card a little, a click
// or tap opens it.
import * as THREE from 'three';
import { Spring } from './spring.js';
import { slab } from './slab.js';
import { gussetGeometry, poseGussets } from './gussets.js';
import { inkMaterial } from './ink-material.js';
import { regionUv, lidCell } from './prints.js';
import { GRID, DISTRICT_NAMES, T } from './layout.js';

export const LID_H = 0.62;
const LID_T = 0.006, HINGE_NZ = 0.1;
export const LEAN = 0.2;                 // how far past upright a card leans back
const OPEN = Math.PI / 2 + LEAN;
const PIVOT_Y = T / 2 + LID_T / 2 + 0.0015;
const GUSSET = 0.15, GUSSET_IN = 0.008;   // the side supports: their side, and how far in from the card's ends

function lidGeometry(i, w) {
  const f = lidCell(i, false), b = lidCell(i, true);
  return slab([-w / 2, 0, -LID_T / 2, w / 2, LID_H, LID_T / 2], (face, u, v) => {
    if (face === 'front') return regionUv(f, u, v);
    if (face === 'back') return regionUv(b, 1 - u, 1 - v);
    return regionUv(f, 0.015, 0.03);
  });
}

export function buildLids(sheet, texture) {
  const material = inkMaterial({ map: texture });
  const gussetMaterial = inkMaterial({ map: texture, side: THREE.DoubleSide });
  const lids = DISTRICT_NAMES.map((name, i) => {
    const r = GRID.findIndex((row) => row.includes(name));
    const c = GRID[r].indexOf(name);
    const mesh = new THREE.Mesh(lidGeometry(i, 1.3), material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.userData.lid = i;
    const gussets = new THREE.Mesh(gussetGeometry(regionUv(lidCell(i, false), 0.015, 0.03)), gussetMaterial);
    gussets.castShadow = gussets.receiveShadow = true;
    gussets.frustumCulled = false;
    sheet.cell(c, r).node.add(mesh, gussets);
    return { i, name, c, r, mesh, gussets, width: 1.3, user: false, hover: 0,
      spring: new Spring(0, { omega: 7, zeta: 0.3, lo: 0, hi: OPEN + 0.32, bounce: 0.25 }) };
  });

  const R = new THREE.Matrix4();
  function pose(l) {
    const [x0, z0, x1, z1] = sheet.bounds(l.c, l.r);
    const w = Math.min(1.3, (x1 - x0) * 0.82);
    if (Math.abs(w - l.width) > 1e-3) {
      l.mesh.geometry.dispose(); l.mesh.geometry = lidGeometry(l.i, w);
      l.width = w;
    }
    const cx = (x0 + x1) / 2, cz = z0 + HINGE_NZ * (z1 - z0);
    R.makeRotationX(Math.PI / 2 - l.spring.x).setPosition(cx, PIVOT_Y, cz);
    l.mesh.matrix.copy(R);
    const hw = w / 2 - GUSSET_IN;
    const L = Math.min(GUSSET, (x1 - x0) / 2 - hw - 0.01);
    poseGussets(l.gussets.geometry, { cx, y: PIVOT_Y, cz, hw, th: l.spring.x, L, fy: T / 2 + 0.0008 });
  }

  return {
    lids, material,
    // open(l) -> 0..1 how far the story has this card up; hover adds a lift
    update(dt, open, still) {
      for (const l of lids) {
        l.spring.target = OPEN * open(l) + l.hover * 0.38 * (1 - open(l));
        if (still) l.spring.snap(); else l.spring.step(dt);
        pose(l);
      }
    },
    // how far the department is up (pi/2 standing), whatever the card's lean
    angle(i) { return lids[i] ? lids[i].spring.x * (Math.PI / 2) / OPEN : 0; },
    meshes() { return lids.map((l) => l.mesh); },
  };
}
