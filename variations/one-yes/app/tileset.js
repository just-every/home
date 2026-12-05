// A set of tiles: an instanced mesh (and its shadows) whose fall is decided on the GPU from two times per tile, which
// this file writes when something knocks them. Knocks are cheap (a touch finds the tiles under it by row), so every
// pointer move can knock, and the answer is on the next frame.
import * as THREE from 'three';
import { FALL, NEVER } from './config.js';
import { makeTileMaterial } from './tile-material.js';
import { makeCardGeometry, makeSlabGeometry } from './tile-geometry.js';
import { makeShadowMaterial } from './ground.js';
import { rowRange } from './layout.js';

export class TileSet {
  // near: how many tiles (from the front) are drawn as full cards; the rest as slabs. twist: 1 to curve to the horizon
  constructor(layout, atlas, { near = layout.count, twist = 0 } = {}) {
    this.layout = layout;
    const n = layout.count;
    this.t = new Float32Array(n * 2).fill(NEVER);
    const seed = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { seed[i * 2] = layout.yaw[i]; seed[i * 2 + 1] = Math.random(); }
    // two draws over the same per-tile data: [0, near) and [near, n)
    const part = (a, b) => {
      const attrT = new THREE.InstancedBufferAttribute(this.t.subarray(a * 2, b * 2), 2).setUsage(THREE.DynamicDrawUsage);
      const attrPS = new THREE.InstancedBufferAttribute(layout.pos.subarray(a * 4, b * 4), 4);
      return { attrT, attrPS, n: b - a, attrs: {
        iPS: attrPS,
        iT: attrT,
        iSD: new THREE.InstancedBufferAttribute(seed.subarray(a * 2, b * 2), 2),
      } };
    };
    const parts = [[part(0, near), makeCardGeometry()], [part(near, n), makeSlabGeometry()]].filter(([p]) => p.n > 0);
    this.attrTs = parts.map(([p]) => p.attrT);
    this.attrPSs = parts.map(([p]) => p.attrPS);
    const tileMat = makeTileMaterial(atlas, twist), shadowMat = makeShadowMaterial(twist);
    const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.group = new THREE.Group();
    for (const [p, geo] of parts) {
      const sh = this.#mesh(quad, shadowMat, p.attrs, p.n);
      sh.renderOrder = 1;
      this.group.add(sh, this.#mesh(geo, tileMat, p.attrs, p.n));
    }
    this.dirty = false;
  }

  #mesh(geo, mat, attrs, n) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = geo.index; g.attributes.position = geo.attributes.position;
    g.attributes.normal = geo.attributes.normal; g.attributes.uv = geo.attributes.uv;
    for (const k in attrs) g.setAttribute(k, attrs[k]);
    g.instanceCount = n;
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    return m;
  }

  get count() { return this.layout.count; }

  // resize one tile (0: gone into the ground)
  setScale(i, s) { this.layout.pos[i * 4 + 2] = s; for (const a of this.attrPSs) a.needsUpdate = true; }

  scaleAt(z) { const [r0] = rowRange(this.layout, z, z); return this.layout.rows[Math.min(Math.max(r0, 0), this.layout.rows.length - 1)].scale; }

  // can a tile be knocked at time h? Not while it is down or standing up; a pending fall may be pulled earlier.
  #free(i, now, h) {
    const t0 = this.t[i * 2], t1 = this.t[i * 2 + 1];
    if (t0 > now) return h < t0;
    return now >= t1 + FALL.rise * 0.8;
  }

  #set(i, h, dwell) {
    this.t[i * 2] = h;
    this.t[i * 2 + 1] = h + FALL.dur + dwell;
    this.dirty = true;
  }

  // a ripple from (x, z): tiles within r fall, each a beat after the one before it (speed in tiles' own units, so a
  // ripple far off is as quick to the eye as one up close)
  knock(x, z, r, now, speed = 22, dwell = FALL.dwell) {
    const L = this.layout;
    const [r0, r1] = rowRange(L, z - r * 1.6, z + r * 1.6);
    const sc = L.rows[Math.min(Math.max(r0, 0), L.rows.length - 1)].scale;   // the ripple travels at the touched tiles' own pace
    for (let ri = Math.max(0, r0); ri <= r1 && ri < L.rows.length; ri++) {
      const row = L.rows[ri], s = sc, rr = r;
      const dz = row.z - z, dzs = dz * dz;
      if (dzs > rr * rr) continue;
      const half = Math.sqrt(rr * rr - dzs);
      const c0 = Math.max(0, Math.ceil((x - half - row.x0) / row.dx)), c1 = Math.min(row.n - 1, Math.floor((x + half - row.x0) / row.dx));
      for (let c = c0; c <= c1; c++) {
        const i = row.start + c, dx = row.x0 + c * row.dx - x;
        const d = Math.sqrt(dx * dx + dzs);
        const h = now + d / (speed * s) + Math.random() * 0.012;
        if (this.#free(i, now, h)) this.#set(i, h, dwell + Math.random() * FALL.dwellSpread);
      }
    }
  }

  // a ring from (x, z) that takes the whole field to colour: out to `reach` in `secs`, quickening with distance so it
  // crosses the screen at an even pace; then every tile stands again in the order it fell
  wave(x, z, now, { secs = 1.9, reach = 440, near = 3, hold = 9, back = 3.2 } = {}) {
    const L = this.layout, k = Math.log(reach / near) / secs;
    for (let ri = 0; ri < L.rows.length; ri++) {
      const row = L.rows[ri], dz = row.z - z;
      for (let c = 0; c < row.n; c++) {
        const i = row.start + c, dx = row.x0 + c * row.dx - x;
        const d = Math.sqrt(dx * dx + dz * dz);
        const h = now + 0.04 + Math.log(Math.max(d, near) / near) / k;
        if (!this.#free(i, now, h) && this.t[i * 2 + 1] > now + hold) continue;
        this.t[i * 2] = h;
        this.t[i * 2 + 1] = h + FALL.dur + hold + (d / reach) * back;
      }
    }
    this.dirty = true;
  }

  // run a delay per tile: set each tile down at now + delay(i), staying down `hold` seconds (-1: never stand)
  run(delayOf, now, hold) {
    for (let i = 0; i < this.layout.count; i++) {
      const d = delayOf(i);
      if (d == null) continue;
      this.t[i * 2] = now + d;
      this.t[i * 2 + 1] = hold < 0 ? NEVER * 0.5 : now + d + FALL.dur + hold;
    }
    this.dirty = true;
  }

  // every tile up now
  reset() { this.t.fill(NEVER); this.dirty = true; }

  // every tile down already, staying down
  lie() { for (let i = 0; i < this.layout.count; i++) { this.t[i * 2] = -10; this.t[i * 2 + 1] = NEVER * 0.5; } this.dirty = true; }

  flush() { if (this.dirty) { for (const a of this.attrTs) a.needsUpdate = true; this.dirty = false; } }
}
