// One renderer, one canvas, one scene for the whole page. The stages decide which set of tiles shows and where the
// camera stands; this file draws.
import * as THREE from 'three';
import { PAPER, SMALL, STILL, NEAR_Z } from './config.js';
import { untwist, dropAt } from './twist.js';
import { shared } from './tile-material.js';
import { makeFloor } from './ground.js';
import { TileSet } from './tileset.js';
import { fieldLayout, chainLayout, pointsLayout } from './layout.js';
import { WAITING, buildAtlas } from './atlas.js';
import { applyShot, groundAt } from './rig.js';

// the three decisions that wait: in a row, so their cards line up above them (closer together on a squarer screen, so
// the outer cards stay whole)
const ASK_X = SMALL ? 3.1 : 5.4 * Math.min(1, innerWidth / innerHeight / 1.6);
export const ASKS = SMALL
  ? [{ x: -ASK_X, z: -3.2, scale: 2.3 }, { x: 0, z: -3.2, scale: 2.3 }, { x: ASK_X, z: -3.2, scale: 2.3 }]
  : [{ x: -ASK_X, z: 0, scale: 2.4 }, { x: 0, z: 0, scale: 2.4 }, { x: ASK_X, z: 0, scale: 2.4 }];

export class World {
  constructor(canvas, tools) {
    this.canvas = canvas; this.tools = tools;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setClearColor(PAPER, 1);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 1200);
    this.scene.add(makeFloor());
    this.clock0 = performance.now();
    this.pointer = { x: 0, y: 0 };
    this.shot = null; this.live = true; this.frameMs = []; this.split = null; this.passCams = new Map(); this.camCache = new Map();
  }

  async build() {
    const { texture } = await buildAtlas(this.tools);
    const fl = fieldLayout({ density: SMALL ? 0.85 : 1 });
    const near = fl.rows.filter((r) => r.z > NEAR_Z).reduce((n, r) => n + r.n, 0);
    this.field = new TileSet(fl, texture, { near, twist: 1 });
    this.chain = new TileSet(SMALL ? chainLayout({ depth: 15, dz: 0.5 }) : chainLayout({ depth: 20, dz: 0.5 }), texture);
    this.asks = ASKS.map((a) => ({ ...a, mark: WAITING }));
    this.quilt = new TileSet(pointsLayout(this.asks), texture);   // the few that wait
    this.scene.add(this.field.group, this.chain.group, this.quilt.group);
    this.sets = [this.field, this.chain, this.quilt];
    this.show(this.field);
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  get now() { return (performance.now() - this.clock0) / 1000; }

  show(set, ...also) {
    for (const s of this.sets) s.group.visible = s === set || also.includes(s);
    this.current = set;
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, SMALL ? 1.5 : 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.aspect = w / h;
    this.camera.userData.sy = null;
    this.fogField = w / h < 1 ? [20, 105] : [24, 125];
    this.fog(this.far);
  }

  // the field fades to paper a long way off; the chain and the quilt are looked down on from above and keep their colour
  fog(far) { this.far = far; shared.uFog.value.set(...(far ? [400, 900] : this.fogField)); }

  // where on the ground a screen point lands, in the current set's own coordinates (the field's curve undone)
  ground(clientX, clientY) {
    const nx = (clientX / innerWidth) * 2 - 1, ny = -(clientY / innerHeight) * 2 + 1;
    if (this.current !== this.field) { const g = groundAt(this.camera, nx, ny); return g ? { x: g.x, z: g.z } : null; }
    // the field bends away beyond the near ground: find where the ray meets it by a few steps, then undo its curve
    let drop = 0, g = null;
    for (let i = 0; i < 4; i++) { g = groundAt(this.camera, nx, ny, drop); if (!g) return null; drop = dropAt(g.x, g.z); }
    return untwist(g.x, g.z);
  }

  // how many world units a screen length of px covers at the ground point (for a touch of constant size on screen)
  worldPerPx(g) {
    const d = Math.hypot(this.camera.position.x - g.x, this.camera.position.y, this.camera.position.z - g.z);
    return (2 * d * Math.tan((this.camera.fov * Math.PI) / 360)) / innerHeight;
  }

  setShot(shot) { this.shot = shot; }

  // where two sections that each carry a picture meet on screen, each picture is drawn only over its own section: the
  // upper one above the seam (y, px from the top), the lower one (its shot and its sets) below it
  setSplit(split) { this.split = split; }

  // the camera a set was last drawn with (for placing words on it), and whether it was drawn at all this frame
  camFor(set) { return this.split ? this.passCams.get(set) ?? this.camera : this.camera; }
  drawn(set) { return this.split ? this.passCams.has(set) : set.group.visible; }

  #aim(shot) {
    const t = this.now;
    applyShot(this.camera, shot, STILL ? 0 : t, STILL ? 0 : this.pointer.x, STILL ? 0 : this.pointer.y);
  }

  frame() {
    shared.uTime.value = this.now;
    for (const s of this.sets) s.flush();
    const r = this.renderer, sp = this.split;
    if (!sp) {
      if (this.shot) this.#aim(this.shot);
      r.render(this.scene, this.camera);
      return;
    }
    const w = innerWidth, h = innerHeight, y = Math.round(sp.y);
    const vis = this.sets.map((s) => s.group.visible);
    this.passCams.clear();
    r.setScissorTest(true);
    // the other stage's picture first, then the current one's, so the camera is left where the page's overlays expect
    const pass = (shot, sets, below) => {
      for (const s of this.sets) s.group.visible = sets.includes(s);
      this.#aim(shot);
      if (below) r.setScissor(0, 0, w, h - y); else r.setScissor(0, h - y, w, y);
      r.render(this.scene, this.camera);   // (rendering brings the camera's matrices up to date, so copy it after)
      for (const s of sets) {
        if (!this.camCache.has(s)) this.camCache.set(s, new THREE.PerspectiveCamera());
        this.passCams.set(s, this.camCache.get(s).copy(this.camera));
      }
    };
    const current = this.sets.filter((s, i) => vis[i]);
    if (sp.lowerIsCurrent) { pass(sp.otherShot, sp.otherSets, false); pass(this.shot, current, true); }
    else { pass(sp.otherShot, sp.otherSets, true); pass(this.shot, current, false); }
    this.sets.forEach((s, i) => { s.group.visible = vis[i]; });
    r.setScissorTest(false);
  }
}
