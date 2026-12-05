// The drum world: ~252k instanced desks placed on the inside of a cylinder from grid ids,
// ~40k sheets advected along lanes, and the drum surface itself. One engraving material family.
import * as THREE from 'three';
import { builder, box, cylinder, toGeometry, sheet } from './geometry.js';
import { deskVert, objVert, logoVert } from './shaders.js';
import { drumVert, laneVert, railVert } from './shaders-lane.js';
import { DESK_MODE } from './district-data.js';
import { inkFrag } from './inkfrag.js';
import { buildMarkAtlas } from './marks.js';
import { RUN } from './colour-glsl.js';
import { RING } from './ring-math.js';

export const W = {
  F: 13, RW: 12, SOFF: 6, COLS: 45, ROWS: 280, SPZ: 3.0, Z0: -3.8, NEAR_ROWS: 110,
  DESK_TOP: 0.78, LANE_X: -0.35, LANE_H: 1.03, OWN: 1.8,
  PER_LANE: 1000, SHEET_SP: 0.84, Z_START: 10, LANE_SPEED: 0.9, SEG_LEN: 26,
  DISTRICTS: 9, DCOLS: 5, SHEET_W: 0.52, SHEET_D: 0.66,
};
// the drum's cross-section is a stadium: a level floor 2F wide, walls of radius RW that close overhead
W.PER = 4 * W.F + 2 * Math.PI * W.RW;
W.SPS = W.PER / W.COLS;
W.LANE_LEN = W.PER_LANE * W.SHEET_SP;

const hex = (h) => new THREE.Vector3(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255);

export const PALETTE = {
  paper: 0xf2ecdf, sheet: 0xfffcf4, ink: 0x172d63, deep: 0x0c2152, verm: 0xe0482b,
};

export const markAtlas = buildMarkAtlas();

export function makeUniforms(){
  return {
    uMarks: { value: markAtlas.texture }, uOutline: { value: markAtlas.outlines }, uWash: { value: markAtlas.wash },
    uTime: { value: 0 }, uF: { value: W.F }, uRw: { value: W.RW }, uPer: { value: W.PER }, uSOff: { value: W.SOFF },
    uCols: { value: W.COLS }, uSpZ: { value: W.SPZ },
    uZ0: { value: W.Z0 }, uRows: { value: W.ROWS }, uTwist: { value: TWIST_MAX }, uSpS: { value: W.SPS },
    uHover: { value: new THREE.Vector3(-9, -9, 0) }, uPing: { value: new THREE.Vector4(-9, -9, -99, 0) },
    uRingFront: { value: -1 }, uRingAmp: { value: 0 }, uRailPx: { value: 1.3 },
    uLaneT: { value: 0 }, uYourT: { value: 0 }, uSp: { value: W.SHEET_SP }, uLaneLen: { value: W.LANE_LEN },
    uZStart: { value: W.Z_START }, uSpeed: { value: W.LANE_SPEED }, uLaneX: { value: W.LANE_X },
    uLaneH: { value: W.LANE_H }, uDeskTop: { value: W.DESK_TOP }, uOwn: { value: W.OWN },
    uPaper: { value: hex(PALETTE.paper) }, uSheetPaper: { value: hex(PALETTE.sheet) },
    uInk: { value: hex(PALETTE.ink) }, uInkDeep: { value: hex(PALETTE.deep) }, uVerm: { value: hex(PALETTE.verm) },
    uLight: { value: new THREE.Vector3(-0.16, 0.9, 0.24) },
    uPitch: { value: 3.4 }, uFadeDist: { value: 115 }, uRes: { value: new THREE.Vector2(1, 1) },
    uClearRect: { value: new THREE.Vector4(0, 0, 0, 0) }, uClearAmt: { value: 0 }, uClearLift: { value: 0.55 }, uNavBand: { value: 100 },
    uTrays: { value: 0 },   // how far the policy trays have risen (desk.js)
    uYourCut: { value: 1e4 },   // your lane's sheets past this axial z are not drawn (desk.js)
    uTint: { value: 0 }, uLocal: { value: new THREE.Vector4(-1, 0, 0, 0) }, uCone: { value: 1 }, uReveal: { value: 1e4 },
    uVP: { value: new THREE.Vector2(0, 0) }, uFocal: { value: 1000 },
    uFocus: { value: new THREE.Vector2(-9, 0) },   // ?tool=<slug>: (column, amount), set by focus.js; 0 = off
    uRuns: { value: Array.from({ length: RUN.slots }, () => new THREE.Vector4(-1, -1, 0, 0)) },   // the colour runs (colour-run.js)
    uRunCols: { value: Array.from({ length: Math.ceil(RUN.slots / 4) }, () => new THREE.Vector4(-9, -9, -9, -9)) },
    uRunRows: { value: new THREE.Vector2(1e9, -1e9) },   // the nearest and furthest row any run covers (colour-run.js)
    uKeep: { value: 0 },
    uRingR: { value: RING.R }, uGround: { value: RING.G },   // the ring every flat point is wrapped round (ring-math.js)
    uHop: { value: 0 }, uAir: { value: 1 },
  };
}

export function inkMaterial(shared, vertexShader, own = {}, opts = {}){
  return new THREE.ShaderMaterial({
    vertexShader, fragmentShader: inkFrag,
    uniforms: { ...shared, uVermOn: { value: 0 }, uLaneSheet: { value: 0 }, ...own },
    defines: opts.defines || {},
    side: opts.side ?? THREE.FrontSide,
    transparent: !!opts.transparent,
    depthWrite: !opts.transparent,
  });
}

function deskGeometry(full){
  const g = builder();
  const T = W.DESK_TOP;
  if (full){
    // a slab desk: a heavy top that overhangs a recessed body, and a cylinder lamp
    box(g, 0, T - 0.07, 0, 0.95, 0.07, 0.65);
    box(g, 0, (T - 0.14) / 2, 0, 0.74, (T - 0.14) / 2, 0.46, ['ny', 'py']);
    cylinder(g, 0.6, T, -0.32, 0.13, 0.3, 18);
  } else {
    box(g, 0, T / 2, 0, 0.95, T / 2, 0.65, ['ny']);
    if (DESK_MODE === 'cylinder') box(g, 0.6, T + 0.15, -0.32, 0.1, 0.15, 0.1, ['ny']);   // the far lamp
  }
  return toGeometry(g, true);
}

export function buildWorld(scene, shared){
  const out = {};

  // desks: near rows at full detail, the rest as blocks (sub-10px by then)
  const nearGeo = deskGeometry(true);
  nearGeo.instanceCount = W.COLS * W.NEAR_ROWS;
  const farGeo = deskGeometry(false);
  farGeo.instanceCount = W.COLS * (W.ROWS - W.NEAR_ROWS);
  const own = () => ({ uRowBase: { value: 0 } });
  // ?desk=logo (default): a standing logo replaces each lamp; ?desk=cylinder: lamps stay, marks print on a face
  const deskDefs = DESK_MODE === 'logo' ? { DESK_LOGO: 1 } : { MARK_FLAT: 1 };
  const nearMat = inkMaterial(shared, deskVert, own(), { defines: deskDefs });
  const farMat = inkMaterial(shared, deskVert, own(), { defines: deskDefs });
  farMat.uniforms.uRowBase.value = W.NEAR_ROWS;
  for (const [geo, mat, name] of [[nearGeo, nearMat, 'desks-near'], [farGeo, farMat, 'desks-far']]){
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.userData.interior = true;
    m.frustumCulled = false;
    scene.add(m);
  }
  out.deskCount = W.COLS * W.ROWS;
  // band culling: past ~520 m from the eye a desk has faded to bare paper (alpha < 1/1000 at uFadeDist 115; the cut
  // moves out with the fade as the camera pulls back),
  // so only the rows short of that are drawn. The rows are laid out near to far, so this is one range.
  const FADE_CUT = 520;
  out.cull = (camZ, reach = 1) => {
    const rowMax = Math.ceil((W.Z0 - (camZ - FADE_CUT * reach)) / W.SPZ);
    farGeo.instanceCount = W.COLS * Math.min(Math.max(rowMax - W.NEAR_ROWS, 0), W.ROWS - W.NEAR_ROWS);
    if (logoGeo) logoGeo.instanceCount = W.COLS * Math.min(Math.max(rowMax, 0), W.ROWS);
  };
  const logoGeo = DESK_MODE === 'logo' ? buildLogos(scene, shared) : null;

  // drum surface (angle in position.x, axial coordinate in position.z)
  const seg = 448;
  const pos = [], idx = [];
  // rings every metre near the camera's range, then geometric
  const zs = [];
  for (let z = 30; z > -90; z -= 1) zs.push(z);
  // then geometric out to the hall's far end, where the tube it lines is closed (ring.js)
  for (let z = -90; z > RING.HALL_END; z *= 1.06) zs.push(z);
  zs.push(RING.HALL_END);
  for (let i = 0; i <= seg; i++){
    for (const z of zs) pos.push((i / seg - 0.5) * W.PER, 0, z); // arc length; seam overhead
  }
  const nz = zs.length;
  for (let i = 0; i < seg; i++){
    for (let j = 0; j < nz - 1; j++){
      const a = i * nz + j, b = (i + 1) * nz + j;
      idx.push(a, b, b + 1, a, b + 1, a + 1);
    }
  }
  const drumGeo = new THREE.BufferGeometry();
  drumGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  drumGeo.setIndex(idx);
  const drum = new THREE.Mesh(drumGeo, inkMaterial(shared, drumVert, {}, { side: THREE.DoubleSide }));
  drum.frustumCulled = false;
  drum.renderOrder = 1; // after desks: most of it is hidden behind them
  scene.add(drum);

  // lanes of sheets, and the ink rails under them (straight pieces + junction hops)
  const segs = Math.ceil((W.LANE_LEN + W.Z_START) / W.SEG_LEN) + 1;
  const laneU = {
    uPerLane: { value: W.PER_LANE }, uSegLen: { value: W.SEG_LEN },
    uSegs: { value: segs }, uSeg0: { value: Math.floor(-W.Z_START / W.SEG_LEN) },
  };
  const sg = builder();
  sheet(sg, W.SHEET_W, W.SHEET_D);
  const laneGeo = toGeometry(sg, true);
  laneGeo.instanceCount = W.COLS * W.PER_LANE;
  const laneMat = inkMaterial(shared, laneVert, laneU, { side: THREE.DoubleSide });
  laneMat.uniforms.uLaneSheet.value = 1;
  const lanes = new THREE.Mesh(laneGeo, laneMat);
  lanes.frustumCulled = false;
  lanes.name = 'lanes';
  scene.add(lanes);

  const M = 10, rp = [], ri = [];
  for (let i = 0; i <= M; i++) rp.push(i / M, -1, 0, i / M, 1, 0);
  for (let i = 0; i < M; i++){ const a = i * 2; ri.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const railGeo = new THREE.InstancedBufferGeometry();
  railGeo.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
  railGeo.setIndex(ri);
  railGeo.instanceCount = 2 * W.COLS * segs;
  const railMat = inkMaterial(shared, railVert, laneU, { side: THREE.DoubleSide, transparent: true, defines: { RAIL: 1 } });
  const rails = new THREE.Mesh(railGeo, railMat);
  rails.frustumCulled = false;
  rails.name = 'rails';
  rails.renderOrder = 2;
  scene.add(rails);

  out.laneMat = laneMat;
  out.sheetCount = W.COLS * W.PER_LANE;
  out.railCount = railGeo.instanceCount;
  return out;
}

// the standing logos: one instanced primitive for every desk (the vertex stage places it where the lamp was,
// the atlas cuts the silhouette). Three layers across the slab's thickness (two faces and one inner layer that
// reads as its edge) and a small foot box.
function buildLogos(scene, shared){
  const pos = [], lay = [], idx = [];
  const L = 3;
  for (let i = 0; i < L; i++){
    const z = 0.5 - i / (L - 1), b = pos.length / 3;
    pos.push(-0.5, 0, z, 0.5, 0, z, 0.5, 1, z, -0.5, 1, z);
    const l = i === 0 || i === L - 1 ? 0 : 1;
    lay.push(l, l, l, l);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const fg = builder();
  box(fg, 0, -0.5, 0, 0.5, 0.5, 0.5, ['ny']);
  const b0 = pos.length / 3;
  for (let i = 0; i < fg.pos.length; i++) pos.push(fg.pos[i]);
  for (let i = 0; i < fg.pos.length / 3; i++) lay.push(2);
  for (const i of fg.idx) idx.push(b0 + i);
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('layer', new THREE.Float32BufferAttribute(lay, 1));
  geo.setIndex(idx);
  geo.instanceCount = 0;
  // blended, so the cut edge can be anti-aliased (inkfrag.js writes its coverage as alpha); it still writes depth and
  // draws first among the blended parts, right after the opaque world, as it did when it was opaque: the rails, the
  // district plates and everything else blended still draw over it. Only its one-pixel edge ever blends.
  const mat = inkMaterial(shared, logoVert, {}, { side: THREE.DoubleSide, transparent: true });
  mat.depthWrite = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -1;
  mesh.name = 'logos';
  mesh.frustumCulled = false;
  scene.add(mesh);
  return geo;
}

// helpers shared by story / interaction code (mirrors of the GLSL in glsl-common.js)
export const wrapS = (s) => s - W.PER * Math.floor(s / W.PER + 0.5);

// The hall twists about its own axis as it recedes: nothing within 25 m (all you read or touch) moves, and by 320 m
// the drum has turned TWIST_MAX, so the rows spiral gently into the vanishing point. One constant, felt not seen.
export const TWIST_MAX = 0.31;   // radians, about 18 degrees
// the twist at depth z, in metres of arc length round the drum
export function twistAt(twist, z){
  const x = Math.min(Math.max((-z - 25) / (320 - 25), 0), 1);
  return (twist * x * x * (3 - 2 * x) * W.PER) / (Math.PI * 2);
}

// angle of the inward normal at arc length s (0 floor, +-pi/2 walls, +-pi ceiling)
export function phiOf(s){
  s = wrapS(s + W.SOFF);
  const a = Math.abs(s);
  const ph = a <= W.F ? 0 : Math.min((a - W.F) / W.RW, Math.PI);
  return s < 0 ? -ph : ph;
}

// point at height h above the surface at arc length s, axial z
export function drumPoint(s, h, z, target = new THREE.Vector3()){
  const ph = phiOf(s);
  s = wrapS(s + W.SOFF);
  const a = Math.abs(s), sg = s < 0 ? -1 : 1;
  let x, y;
  if (a <= W.F){ x = s; y = -W.RW; }
  else if (a < W.F + Math.PI * W.RW){ const q = (a - W.F) / W.RW; x = sg * (W.F + W.RW * Math.sin(q)); y = -W.RW * Math.cos(q); }
  else { x = sg * (W.F - (a - W.F - Math.PI * W.RW)); y = W.RW; }
  return target.set(x - Math.sin(ph) * h, y + Math.cos(ph) * h, z);
}

// inverse: arc length of the surface point nearest a world point (inside the drum)
export function sOf(x, y){
  const ax = Math.abs(x), sg = x < 0 ? -1 : 1;
  let s;
  if (ax <= W.F) s = y < 0 ? x : sg * (W.F + Math.PI * W.RW + (W.F - ax));
  else s = sg * (W.F + W.RW * Math.atan2(ax - W.F, -y));
  return wrapS(s - W.SOFF);
}

export function deskAnchor(col, row, h, twist, target = new THREE.Vector3()){
  const z = W.Z0 - row * W.SPZ;
  return drumPoint(wrapS(col * W.SPS) + twistAt(twist, z), h, z, target);
}

// nine districts of five columns, your lane at the centre of district 0 (mirrors districtOf in glsl-common.js)
export function districtOf(col){
  const d = Math.floor((col + 0.5 * W.DCOLS) / W.DCOLS);
  return ((d % W.DISTRICTS) + W.DISTRICTS) % W.DISTRICTS;
}
export { DISTRICTS } from './district-data.js';

export { objVert };
