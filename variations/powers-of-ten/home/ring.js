// The large scales: thirty-five lanes of paper tubes (Nectar's hall, where the page opens, is one of them) on the
// inside of a paper band that closes into a ring, and the giant desk the ring stands on with its one sheet. Built once; drawn with one
// fragment stage (macro-frag.js).
import * as THREE from 'three';
import { RING } from './ring-math.js';
import { tubeVert, tileVert, giantVert } from './macro-vert.js';
import { macroFrag } from './macro-frag.js';
import { buildGiantDesk } from './giant.js';

// a growing mesh with an extra per-vertex 'part'
function mk(){ return { pos: [], nrm: [], uv: [], part: [], idx: [] }; }
function v(g, p, n, uv, part){ g.pos.push(...p); g.nrm.push(...n); g.uv.push(...uv); g.part.push(part); return g.pos.length / 3 - 1; }
// a triangle wound so its front faces along want
function tri(g, a, b, c, want){
  const P = (i) => [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]];
  const A = P(a), B = P(b), C = P(c);
  const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
  const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  if (n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0) g.idx.push(a, c, b); else g.idx.push(a, b, c);
}
function geo(g, instanced){
  const out = instanced ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(g.nrm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
  out.setAttribute('part', new THREE.Float32BufferAttribute(g.part, 1));
  out.setIndex(g.idx);
  return out;
}

// the stadium profile (flat 2F, ends of radius r), from the bottom left up over the top to the bottom right:
// [x, y, nx, ny, arc length]
function profile(F, r, n){
  const pts = [];
  for (let i = 0; i <= n; i++){ const a = -Math.PI / 2 - (i / n) * Math.PI; pts.push([-F + r * Math.cos(a), r * Math.sin(a), Math.cos(a), Math.sin(a)]); }
  for (let i = 1; i <= 3; i++) pts.push([-F + (2 * F * i) / 4, r, 0, 1]);
  for (let i = 0; i <= n; i++){ const a = Math.PI / 2 - (i / n) * Math.PI; pts.push([F + r * Math.cos(a), r * Math.sin(a), Math.cos(a), Math.sin(a)]); }
  let s = 0;
  pts.forEach((p, i) => { if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); p.push(s); });
  return pts;
}

function tubeGeometry(){
  const g = mk(), L = RING.TUBE_L, NZ = 14;
  const out = profile(RING.TUBE_F, RING.TUBE_R, 12), per = out[out.length - 1][4];
  const rows = [];
  for (let j = 0; j <= NZ; j++){
    const z = -(j / NZ) * L;
    rows.push(out.map((p) => v(g, [p[0], p[1], z], [p[2], p[3], 0], [p[4] / per, j / NZ], 0)));
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < out.length - 1; i++){
    const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i + 1], d = rows[j + 1][i];
    const n = [out[i][2] + out[i + 1][2], out[i][3] + out[i + 1][3], 0];
    tri(g, a, b, c, n); tri(g, a, c, d, n);
  }
  // the end rims: the paper's cut edge between the hall's own drum (radius 12, floor at -12) and the shell
  const inner = profile(RING.TUBE_F, 12, 12);
  for (const [z, nz] of [[0, 1], [-L, -1]]){
    const o = [...out, [RING.TUBE_F, -RING.TUBE_R], [-RING.TUBE_F, -RING.TUBE_R], out[0]];
    const ii = [...inner, [RING.TUBE_F, -12], [-RING.TUBE_F, -12], inner[0]];
    for (let i = 0; i < o.length - 1; i++){
      const a = v(g, [o[i][0], o[i][1], z], [0, 0, nz], [0, 0], 1), b = v(g, [o[i + 1][0], o[i + 1][1], z], [0, 0, nz], [0, 0], 1);
      const c = v(g, [ii[i + 1][0], ii[i + 1][1], z], [0, 0, nz], [0, 0], 1), d = v(g, [ii[i][0], ii[i][1], z], [0, 0, nz], [0, 0], 1);
      tri(g, a, b, c, [0, 0, nz]); tri(g, a, c, d, [0, 0, nz]);
    }
  }
  return { g, per };
}

// one segment of the band: the ground (10), the outside (11) and the two cut edges (12)
function tileGeometry(){
  const g = mk(), H = RING.HALF, T = RING.THICK, S = RING.SEG, NX = 6, NZ = 28;
  const grid = (y, ny, part) => {
    const id = [];
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) id.push(v(g, [-H + (2 * H * i) / NX, y, -(S * j) / NZ], [0, ny, 0], [i / NX, j / NZ], part));
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++){
      const a = id[j * (NX + 1) + i], b = a + 1, c = a + NX + 2, d = a + NX + 1;
      tri(g, a, b, c, [0, ny, 0]); tri(g, a, c, d, [0, ny, 0]);
    }
  };
  grid(0, 1, 10);
  grid(-T, -1, 11);
  for (const sx of [-1, 1]){
    const id = [];
    for (let j = 0; j <= NZ; j++) for (const y of [0, -T]) id.push(v(g, [sx * H, y, -(S * j) / NZ], [sx, 0, 0], [y === 0 ? 1 : 0, j / NZ], 12));
    for (let j = 0; j < NZ; j++){ const a = j * 2; tri(g, id[a], id[a + 1], id[a + 3], [sx, 0, 0]); tri(g, id[a], id[a + 3], id[a + 2], [sx, 0, 0]); }
  }
  return g;
}

export function buildMacro(scene, shared){
  const { g: tg, per } = tubeGeometry();
  const own = {
    uLanes: { value: RING.LANES }, uLaneP: { value: RING.LANE_P }, uLaneK: { value: RING.LANE_K },
    uSegLen: { value: RING.SEG }, uMouth: { value: RING.MOUTH }, uTubeL: { value: RING.TUBE_L }, uTubePerim: { value: per },
    uFog: { value: 1000 }, uTintAmt: { value: 0.3 }, uFlood: { value: new THREE.Vector2(-99, 0) },
    uSeal: { value: new THREE.Vector2(-99, 0) }, uSend: { value: new THREE.Vector2(0, 0) }, uPrint: { value: 1 },
    uPad: { value: new THREE.Vector4(0, 0, 0, 0) }, uMug: { value: new THREE.Vector3(0, 0, 0) }, uThick: { value: RING.THICK },
  };
  const mat = (vert, side = THREE.DoubleSide) => new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: macroFrag, uniforms: { ...shared, ...own }, side,
  });

  const tubeGeo = geo(tg, true);
  tubeGeo.instanceCount = RING.LANES * RING.SEGS;
  const tubes = new THREE.Mesh(tubeGeo, mat(tubeVert));
  tubes.frustumCulled = false; tubes.name = 'tubes';
  scene.add(tubes);

  const tileGeo = geo(tileGeometry(), true);
  tileGeo.instanceCount = RING.SEGS;
  const tiles = new THREE.Mesh(tileGeo, mat(tileVert, THREE.FrontSide));
  tiles.frustumCulled = false; tiles.name = 'band';
  scene.add(tiles);

  const giant = buildGiantDesk(scene, mat(giantVert, THREE.FrontSide), mat(giantVert, THREE.FrontSide), own);

  return {
    own, tubes, tiles, desk: giant.desk, sheet: giant.sheet,
    meshes: [tubes, tiles, giant.desk, giant.sheet],
  };
}
