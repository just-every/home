// The sheet itself: twelve card panels joined by hinges along the creases. Each hinge turns about its crease (lifted a
// few layers so the folded stack lies cleanly), driven by a spring that overshoots a little and bounces off the table
// and off the stack. The creases can move (the visitor drags them), so every panel is rebuilt from the current
// crease positions; its print stays pinned to it.
import * as THREE from 'three';
import { Spring } from './spring.js';
import { slab } from './slab.js';
import { inkMaterial } from './ink-material.js';
import { regionUv, FRONT, COVER as COVER_PRINT, back } from './prints.js';
import { COLS, ROWS, PW, PH, T, U, XS0, ZS0, ROOT, COVER, HINGES } from './layout.js';

const E = 0.0015;   // panels stop just short of the crease so their cut edges do not fight
// opened flat, every crease keeps a little of its fold: each panel rests this far (radians) from its parent's plane.
// The creases alternate mountain and valley along each chain, so the sheet lies in a gentle zigzag, never a dish.
const REST = 0.03;

export function buildSheet(texture) {
  const group = new THREE.Group();
  const material = inkMaterial({ map: texture });
  const xs = XS0.slice(), zs = ZS0.slice();
  const cells = [];
  for (let r = 0; r < ROWS; r++) {
    cells.push([]);
    for (let c = 0; c < COLS; c++) {
      const node = new THREE.Group();
      node.matrixAutoUpdate = false;
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.cell = { c, r };
      node.add(mesh);
      cells[r].push({ c, r, node, mesh });
    }
  }
  const hinges = HINGES.map((h) => ({ ...h, spring: new Spring(Math.PI, { omega: 7.5, zeta: 0.42, lo: 0, hi: Math.PI, bounce: 0.3 }) }));
  const root = cells[ROOT.r][ROOT.c];
  group.add(root.node);
  for (const h of hinges) cells[h.pr][h.pc].node.add(cells[h.r][h.c].node);

  function geometryFor(c, r) {
    const b = [xs[c] + E, -T / 2, zs[r] + E, xs[c + 1] - E, T / 2, zs[r + 1] - E];
    const cover = c === COVER.c && r === COVER.r;
    return slab(b, (face, u, v) => {
      if (face === 'top') return regionUv(FRONT, (c + u) / COLS, (ROWS - 1 - r + v) / ROWS);
      if (face === 'bottom') return cover ? regionUv(COVER_PRINT, 1 - u, 1 - v) : regionUv(back(r * COLS + c), 1 - u, 1 - v);
      return regionUv(back(r * COLS + c), 0.5, 0.5);
    });
  }
  function rebuild() {
    for (const row of cells) for (const cell of row) {
      cell.mesh.geometry.dispose();
      cell.mesh.geometry = geometryFor(cell.c, cell.r);
    }
  }
  rebuild();

  const m = new THREE.Matrix4(), tp = new THREE.Matrix4(), tn = new THREE.Matrix4();
  function hingeMatrix(h) {
    const th = h.spring.x;
    const lift = h.s * h.h * U;
    if (h.axis === 'x') {
      tp.makeTranslation(0, lift, zs[h.line]); tn.makeTranslation(0, -lift, -zs[h.line]);
      m.makeRotationX(-h.side * h.s * th);
    } else {
      tp.makeTranslation(xs[h.line], lift, 0); tn.makeTranslation(-xs[h.line], -lift, 0);
      m.makeRotationZ(h.side * h.s * th);
    }
    return cells[h.r][h.c].node.matrix.copy(tp).multiply(m).multiply(tn);
  }

  // every panel's four corners on its printed face, as they lie now in the world (clearance.js keeps them off the words)
  const cornerPts = cells.flat().flatMap(() => [0, 1, 2, 3].map(() => new THREE.Vector3()));
  function corners() {
    let i = 0;
    for (const row of cells) for (const cell of row) {
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        cornerPts[i++].set(xs[cell.c + u], T / 2, zs[cell.r + v]).applyMatrix4(cell.node.matrixWorld);
      }
    }
    return cornerPts;
  }

  const flat = (h) => 1 - Math.max(0, h.spring.x - REST) / (Math.PI - REST);

  // the paper's extent, as it lies now in the world: its middle, its width across and how high it stands
  const pt = new THREE.Vector3();
  function span() {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y1 = -Infinity;
    for (const row of cells) for (const cell of row) {
      for (const [u, v] of [[0, 0], [1, 1], [0, 1], [1, 0]]) {
        const p = cell.node.localToWorld(pt.set(xs[cell.c] + u * (xs[cell.c + 1] - xs[cell.c]), 0, zs[cell.r] + v * (zs[cell.r + 1] - zs[cell.r])));
        x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); y1 = Math.max(y1, p.y);
      }
    }
    return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, h: y1 - group.position.y };
  }

  return {
    group, cells, hinges, xs, zs, material, rebuild,
    // open[k]: how far the folds of order k are open, 0 (folded) to 1 (flat); relief: how much fold memory the open
    // creases keep (none while the sheet becomes the paper plane, which is cut from a flat sheet)
    setTargets(open, relief = 1) {
      for (const h of hinges) h.spring.target = Math.PI * (1 - open[h.order]) + REST * relief * open[h.order];
    },
    step(dt, still) {
      for (const h of hinges) { if (still) h.spring.snap(); else h.spring.step(dt); hingeMatrix(h); }
      group.updateMatrixWorld(true);
    },
    // 1 when every crease lies flat
    flatness() { return Math.min(...hinges.map(flat)); },
    // 0 folded … 1 open, on average over the creases
    openness() { return hinges.reduce((a, h) => a + flat(h), 0) / hinges.length; },
    // how open the most open crease is (0 only once every fold has closed), of one order or of all
    widest(order = -1) { return Math.max(...hinges.filter((h) => order < 0 || h.order === order).map(flat)); },
    cell(c, r) { return cells[r][c]; },
    bounds(c, r) { return [xs[c], zs[r], xs[c + 1], zs[r + 1]]; },
    // the middle of the paper as it lies now (the camera follows it while the sheet opens and closes)
    centre(out = new THREE.Vector3()) {
      const s = span();
      return out.set(s.cx, 0, s.cz);
    },
    span, corners,
    restCentre(c, r) { return new THREE.Vector3(XS0[c] + PW / 2, 0, ZS0[r] + PH / 2); },
  };
}
