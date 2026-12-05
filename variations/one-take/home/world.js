// The drum world: ~252k instanced desks placed on the inside of a cylinder from grid ids,
// ~40k sheets advected along lanes, and the drum surface itself. One engraving material family.
import * as THREE from 'three';
import { builder, box, cylinder, toGeometry, sheet } from './geometry.js';
import { deskVert, drumVert, laneVert, railVert, objVert, logoVert } from './shaders.js';
import { DESK_MODE } from './district-data.js';
import { inkFrag } from './inkfrag.js';
import { buildMarkAtlas } from './marks.js';
import { RUN } from './colour-glsl.js';
import { TWIST_MAX, TWIST_D0, TWIST_D1 } from './twist.js';
import { PROPS } from './props.js';

export const W = {
  F: 13, RW: 12, SOFF: 6, COLS: 45, ROWS: 5600, SPZ: 3.0, Z0: -3.8, NEAR_ROWS: 110,
  BEHIND: 170,   // rows of desks behind yours: the flight starts among them and comes home to your desk
  DESK_TOP: 0.78, LANE_X: -0.35, LANE_H: 1.03, OWN: 1.8,
  PER_LANE: 1300, SHEET_SP: 0.84, Z_START: 520, LANE_SPEED: 0.9, SEG_LEN: 26,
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
    uZ0: { value: W.Z0 }, uRows: { value: W.ROWS }, uTwist: { value: 0 }, uSpS: { value: W.SPS },
    uHover: { value: new THREE.Vector3(-9, -9, 0) }, uPing: { value: new THREE.Vector4(-9, -9, -99, 0) },
    uRingFront: { value: -1 }, uRingAmp: { value: 0 }, uRailPx: { value: 1.3 },
    uRingO: { value: new THREE.Vector2(0, 0) }, uRingInk: { value: new THREE.Vector3(0.62, 0.8, 0.86) }, uRingGlow: { value: 0 },
    uRowsBehind: { value: W.BEHIND },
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
    uTint: { value: 0 }, uLocal: { value: new THREE.Vector4(-1, 0, 0, 0) }, uCone: { value: 1 }, uVault: { value: new THREE.Vector2(0.4, 14) }, uReveal: { value: 1e4 },
    uVP: { value: new THREE.Vector2(0, 0) }, uFocal: { value: 1000 },
    uFocus: { value: new THREE.Vector2(-9, 0) },   // ?tool=<slug>: (column, amount), set by focus.js; 0 = off
    uRuns: { value: Array.from({ length: RUN.slots }, () => new THREE.Vector4(-1, -1, 0, 0)) },   // the colour runs (colour-run.js)
    uRunCols: { value: Array.from({ length: Math.ceil(RUN.slots / 4) }, () => new THREE.Vector4(-9, -9, -9, -9)) },
    uRunRows: { value: new THREE.Vector2(1e9, -1e9) },   // the nearest and furthest row any run covers (colour-run.js)
    uKeep: { value: 0 },   // the district view: every mark keeps its colours (colour-run.js)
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
    // a slab desk: a heavy top over a knee hole, a drawer pedestal on the left, a panel leg on the right and a modesty
    // panel across the back, so the dark gap under the top reads (every part inside the old body's bounds: faceTone's
    // `body` in inkfrag.js). On a wall shelf the parts under the top fold away and the top becomes its board (deskVert).
    const B = (T - 0.14) / 2;
    box(g, 0, T - 0.07, 0, 0.95, 0.07, 0.65);
    box(g, -0.5, B, 0, 0.24, B, 0.46, ['ny', 'py']);
    box(g, 0.7, B, 0, 0.04, B, 0.46, ['ny', 'py']);
    box(g, 0.2, B + 0.12, -0.4, 0.46, B - 0.12, 0.025, ['py']);
    cylinder(g, 0.6, T, -0.32, 0.13, 0.3, 18);
    // a wall shelf's cabinet, inset under its top board (built below the floor, y -0.5..-0.1, so deskVert can tell it
    // apart: on a shelf it fills the depth under the board, on a floor desk it folds to a point inside the top)
    box(g, 0, -0.3, 0, 0.87, 0.2, 0.57, ['ny']);
    // what stands on the top (drawn on floor desks near the eye; deskVert, solids.js PROPS): a screen on a foot at
    // the back, facing the aisle, and a tray of papers at the front left
    const P = PROPS;
    box(g, P.screen.x, T + 0.008, P.screen.z - 0.02, 0.09, 0.008, 0.06, ['ny']);
    box(g, P.screen.x, T + 0.06, P.screen.z - 0.035, 0.022, 0.052, 0.014, ['ny', 'py']);
    box(g, P.screen.x, T + P.screen.y0 + 0.5 * P.screen.h, P.screen.z, P.screen.hw, 0.5 * P.screen.h, P.screen.d);
    box(g, P.tray.x, T + 0.022, P.tray.z, P.tray.hw, 0.022, P.tray.hd, ['ny']);
    box(g, P.tray.x, T + 0.047, P.tray.z, P.tray.hw - 0.025, 0.005, P.tray.hd - 0.02, ['ny']);
  } else {
    box(g, 0, T / 2, 0, 0.95, T / 2, 0.65, ['ny']);
    if (DESK_MODE === 'cylinder') box(g, 0.6, T + 0.15, -0.32, 0.1, 0.15, 0.1, ['ny']);   // the far lamp
  }
  return toGeometry(g, true);
}

export function buildWorld(scene, shared){
  const out = {};

  // desks: the rows round the camera at full detail (a window that travels with it), the rest as blocks
  // (sub-10px by then). Rows run from -BEHIND (behind your desk, where the flight starts) to ROWS.
  const nearGeo = deskGeometry(true);
  nearGeo.instanceCount = W.COLS * W.NEAR_ROWS;
  const farGeo = deskGeometry(false);
  farGeo.instanceCount = 0;
  const own = () => ({ uRowBase: { value: 0 } });
  // ?desk=logo (default): a standing logo replaces each lamp; ?desk=cylinder: lamps stay, marks print on a face
  const deskDefs = DESK_MODE === 'logo' ? { DESK_LOGO: 1 } : { MARK_FLAT: 1 };
  const nearMat = inkMaterial(shared, deskVert, own(), { defines: deskDefs });
  const farMat = inkMaterial(shared, deskVert, own(), { defines: deskDefs });
  for (const [geo, mat, name] of [[nearGeo, nearMat, 'desks-near'], [farGeo, farMat, 'desks-far']]){
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.frustumCulled = false;
    scene.add(m);
  }
  out.deskCount = W.COLS * (W.ROWS + W.BEHIND);
  // band culling: past ~520 m from the eye a desk has faded to bare paper, so only rows short of that are drawn.
  // The near window starts NEAR_BACK rows behind the eye (the landing turns round over your desk); the far blocks
  // take over where it ends. Rows behind the near window are never in view.
  const FADE_CUT = 520, NEAR_BACK = 30;
  out.cull = (camZ) => {
    const rowEye = Math.round((W.Z0 - camZ) / W.SPZ);
    const rowMax = Math.min(Math.ceil((W.Z0 - (camZ - FADE_CUT)) / W.SPZ), W.ROWS);
    const n0 = Math.max(rowEye - NEAR_BACK, -W.BEHIND), n1 = n0 + W.NEAR_ROWS;
    nearMat.uniforms.uRowBase.value = n0;
    farMat.uniforms.uRowBase.value = n1;
    farGeo.instanceCount = W.COLS * Math.max(rowMax - n1, 0);
    if (logoGeo){ logoMat.uniforms.uRowBase.value = n0; logoGeo.instanceCount = W.COLS * Math.max(rowMax - n0, 0); }
  };
  const logos = DESK_MODE === 'logo' ? buildLogos(scene, shared) : null;
  const logoGeo = logos && logos.geometry, logoMat = logos && logos.material;

  // drum surface (angle in position.x, axial coordinate in position.z)
  const seg = 448;
  const pos = [], idx = [];
  // rings every metre near the camera's range, then geometric
  const zs = [];
  for (let z = W.Z0 + W.BEHIND * W.SPZ + 40; z > -90; z -= 1.5) zs.push(z);
  for (let z = -90; z > -W.ROWS * W.SPZ; z *= 1.06) zs.push(z);
  zs.push(-W.ROWS * W.SPZ - 200);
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
  const mat = inkMaterial(shared, logoVert, { uRowBase: { value: 0 } }, { side: THREE.DoubleSide, transparent: true });
  mat.depthWrite = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -1;
  mesh.name = 'logos';
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

// helpers shared by story / interaction code (mirrors of the GLSL in glsl-common.js)
export const wrapS = (s) => s - W.PER * Math.floor(s / W.PER + 0.5);

// The hall twist (twist.js): the rows spiral a little into the vanishing point. The vertex stages read it through
// uTwist (glsl-common.js twistAt); everything placed on the CPU goes through hallPoint / hallPhi so it stays on its
// object. The flight and the track live short of TWIST_D0, where it is zero, but go through the same function.
export { TWIST_MAX };
// slow bounded twist, in metres of arc length
export function twistAt(twist, z){
  const x = Math.min(Math.max((-z - TWIST_D0) / (TWIST_D1 - TWIST_D0), 0), 1);
  return (twist * x * x * (3 - 2 * x) * W.PER) / (Math.PI * 2);
}
export const hallPoint = (s, h, z, target) => drumPoint(s + twistAt(TWIST_MAX, z), h, z, target);
export const hallPhi = (s, z) => phiOf(s + twistAt(TWIST_MAX, z));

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
