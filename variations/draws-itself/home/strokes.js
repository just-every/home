// All the hall's lines in one instanced draw: every desk's construction, ink and hatching (desk-shape.js, placed
// in the world), the two fans of construction lines out of the vanishing points, the horizon, and the vermilion
// frames the chips draw round their districts.
import * as THREE from 'three';
import { deskStrokes, KIND } from './desk-shape.js';
import { strokeVert, strokeFrag } from './stroke-glsl.js';
import { H } from './hall.js';

const hex = (h) => new THREE.Color(h);
const LOD_CACHE = [0, 1, 2].map(deskStrokes);
export const lodOf = (dist) => (dist < 46 ? 0 : dist < 125 ? 1 : 2);

function writer(){
  const A = [], B = [], S = [];
  return {
    A, B, S,
    push(p, q, slot, kind, s0, s1){ A.push(p[0], p[1], p[2], slot); B.push(q[0], q[1], q[2], kind); S.push(s0, s1); },
  };
}

// a desk's strokes into world space
function placeDesk(w, desk, slot){
  const s = desk.rot ? -1 : 1;
  const tw = (v) => [desk.x + s * v[0], v[1], desk.z + s * v[2]];
  for (const st of LOD_CACHE[lodOf(desk.dist)]) w.push(tw(st.p), tw(st.q), slot, st.kind, st.s0, st.s1);
}

// construction fans: floor lines along both grid axes, from far out (at the vanishing point) toward the viewer,
// at every aisle edge and at desk-top height, each starting a little after the one before
function fans(w, hall, slotR, slotL, ndx, ndz){
  const FAR = 9000;
  const xs = [], zs = [];
  for (let i = 0; i <= ndx; i++){ const x = H.X0 - i * H.DX; xs.push(x, x - H.AISLE); }
  for (let j = 0; j <= ndz; j++){ const z = H.Z0 - j * H.DZ; zs.push(z, z - H.AISLE); }
  const lay = (list, slot, mk) => list.forEach((v, k) => {
    const s0 = (k / list.length) * 0.55;
    for (const [p, q, kind] of mk(v)) w.push(p, q, slot, kind, s0, s0 + 0.45);
  });
  lay(xs, slotR, (x) => [[[x, 0, -FAR], [x, 0, H.Z0 + 2], KIND.GUIDE]]);
  lay(zs, slotL, (z) => [[[-FAR, 0, z], [H.X0 + 2, 0, z], KIND.GUIDE]]);
  // a few desk-top height lines through the near districts, so the fans read as construction and not a floor grid
  lay(xs.slice(0, 10), slotR, (x) => [[[x - 0.3, 0.78, -FAR], [x - 0.3, 0.78, H.Z0], KIND.GUIDE]]);
  lay(zs.slice(0, 10), slotL, (z) => [[[-FAR, 0.78, z - 0.3], [H.X0, 0.78, z - 0.3], KIND.GUIDE]]);
}

// a vermilion frame round a district on the floor, its corners just crossed like a drafted rectangle
function frame(w, d, slot){
  const hx = (H.DN * H.PX) / 2 + 0.5, hz = (H.DN * H.PZ) / 2 + 0.5, e = 0.2;
  const x0 = d.cx - hx, x1 = d.cx + hx, z0 = d.cz - hz, z1 = d.cz + hz;
  const L = [
    [[x0 - e, 0.02, z1], [x1 + e, 0.02, z1]], [[x1, 0.02, z1 + e], [x1, 0.02, z0 - e]],
    [[x1 + e, 0.02, z0], [x0 - e, 0.02, z0]], [[x0, 0.02, z0 - e], [x0, 0.02, z1 + e]],
  ];
  L.forEach(([p, q], k) => w.push(p, q, slot, KIND.TRAIL, k * 0.2, k * 0.2 + 0.3));
}

export function buildStrokes(scene, hall, slots, ndx, ndz){
  const w = writer();
  hall.desks.forEach((d, i) => placeDesk(w, d, i));
  fans(w, hall, slots.fanR, slots.fanL, ndx, ndz);
  w.push([-1.05, 0, 0], [1.05, 0, 0], slots.horizon, KIND.SCREEN, 0, 1);
  slots.frames.forEach((f) => frame(w, hall.districts[f.district], f.slot));

  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(w.A), 4));
  geo.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(w.B), 4));
  geo.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(w.S), 2));
  geo.instanceCount = w.S.length / 2;
  const mat = new THREE.ShaderMaterial({
    vertexShader: strokeVert, fragmentShader: strokeFrag,
    uniforms: {
      uState: slots.uniforms.uState, uRes: slots.uniforms.uRes, uHorizonY: slots.uniforms.uHorizonY,
      uFade: { value: 260 }, uNear: slots.uniforms.uNear, uFall: slots.uniforms.uFall, uFrameK: slots.uniforms.uFrameK, uFar: slots.uniforms.uFar,
      uInk: { value: hex(0x172d63) }, uHatch: { value: hex(0x4a5f8c) }, uGuide: { value: hex(0x7ea3db) }, uVerm: { value: hex(0xe0482b) },
    },
    transparent: true, depthWrite: false, depthTest: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  scene.add(mesh);
  return { mesh, count: geo.instanceCount };
}
