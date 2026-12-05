// The middle distance: real desks, low in detail (a slab, its two legs, a screen), on the hall's own lattice, from
// where the hall's full desks give way (FAR_HANDOVER) out to where a desk is under three pixels wide, and only beyond
// that the shaded far field (farfield.js). So at no depth does a careful look find a pattern instead of furniture.
// The hand-over from the hall is a per-pixel exchange (the hall's faces drop out where these come in, solids.js), and
// out here too the company is still being drawn: the opening's front runs on through these desks, and now and then
// one is laid again in pale construction, inked in vermilion and washed with its colour.
import * as THREE from 'three';
import { builder, box, toGeometry } from './geometry.js';
import { PARTS } from './desk-shape.js';
import { H, pastelOf } from './hall.js';
import { YAW } from './camera.js';
import { OPEN } from './clock.js';

// where these desks hand over to the far field: a desk this far off is under ~2.6 px wide
export const midReach = (focal) => Math.min(Math.max((2 * focal) / 2.6, 200), 480);
// a per-pixel threshold shared by the hall's faces and these desks, so where one drops out the other comes in
export const IGN = /* glsl */ `float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;

const vert = /* glsl */ `
precision highp float;
attribute vec4 aDesk;     // x, z, facing (+1 / -1), seed
attribute vec3 aTint;
uniform vec2 uFar, uMid;
uniform vec4 uHall;
uniform float uTime;
varying vec3 vN;
varying vec2 vUv;
varying vec3 vTint;
varying float vIn, vOut, vDist, vState, vSeed;
float h11(float x){ return fract(sin(x * 91.3458) * 47453.5453); }
void main(){
  vec2 c = aDesk.xy;
  float dist = length(c - cameraPosition.xz);
  // beside the drawn hall there are no full desks to give way to, so these come in a little nearer there
  vec2 dq = max(max(uHall.xy - c, c - uHall.zw), 0.0);
  float outside = step(0.01, length(dq));
  vIn = smoothstep(uFar.x - 40.0 * outside, uFar.y - 40.0 * outside, dist);
  vOut = 1.0 - smoothstep(uMid.x, uMid.y, dist);
  if (vIn * vOut < 0.002){ gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  vec3 w = vec3(c.x + aDesk.z * position.x, position.y, c.y + aDesk.z * position.z);
  vec4 v = viewMatrix * vec4(w, 1.0);
  gl_Position = projectionMatrix * v;
  vN = normal * vec3(aDesk.z, 1.0, aDesk.z); vUv = uv; vTint = aTint; vDist = -v.z; vSeed = aDesk.w;
  // its state: construction only (0), being inked (0..1), finished (1). The opening's front reaches it last; after
  // that, some desks are laid again now and then, more of them farther out
  float start = ${(OPEN.first + 0.3 + OPEN.wave).toFixed(2)} + 1.6 * smoothstep(uFar.y, uMid.y, dist) + 1.1 * h11(aDesk.w);
  float s = clamp((uTime - start) / 0.7, 0.0, 1.0);
  float period = 5.0 + 7.0 * h11(aDesk.w + 3.1);
  float ph = fract((uTime - start) / period + h11(aDesk.w + 7.7));
  float again = step(h11(aDesk.w + 11.3), 0.07 + 0.08 * smoothstep(uFar.y, uMid.y, dist)) * step(start + 2.0, uTime);
  float redo = ph < 0.3 ? 0.0 : clamp((ph - 0.3) / 0.12, 0.0, 1.0);
  vState = mix(s, min(s, redo), again);
}
`;

const frag = /* glsl */ `
precision highp float;
uniform vec3 uPaper, uLit, uInk, uGuide, uVerm;
uniform vec2 uMid;
varying vec3 vN;
varying vec2 vUv;
varying vec3 vTint;
varying float vIn, vOut, vDist, vState, vSeed;
${IGN}
void main(){
  float n = ign(gl_FragCoord.xy);
  if (n >= vIn) discard;
  if (fract(n + 0.5 + vSeed * 0.013) >= vOut) discard;
  vec3 nn = normalize(vN);
  float shade = nn.y > 0.5 ? 1.0 : abs(nn.x) > 0.5 ? 0.94 : 0.9;
  // the faces: paper, washed with the desk's colour once it is inked
  float wash = smoothstep(0.55, 1.0, vState);
  vec3 col = mix(uLit * shade, vTint * shade, wash * (nn.y > 0.5 ? 0.92 : 0.7));
  // the outline: each face's edges in ink (pale construction before it is inked, wet vermilion while it is)
  vec2 fw = max(fwidth(vUv), 1e-4);
  vec2 e2 = min(vUv, 1.0 - vUv) / fw;
  // a face only a few pixels across is mostly edge: its outline thins away so it reads as a fleck of colour, not ink
  float size = 1.0 / max(fw.x, fw.y);
  float edge = (1.0 - smoothstep(0.35, 1.05, min(e2.x, e2.y))) * mix(0.25, 1.0, smoothstep(2.5, 9.0, size));
  float wet = vState > 0.0 && vState < 1.0 ? 1.0 - smoothstep(0.5, 1.0, vState) : 0.0;
  vec3 line = vState <= 0.0 ? uGuide : mix(uInk, uVerm, wet);
  float la = vState <= 0.0 ? 0.55 : 0.85;
  col = mix(col, line, edge * la);
  // before it is inked the slab is only its outline on the paper
  if (vState <= 0.0 && edge < 0.2) discard;
  // the air between: farther desks a little nearer the paper, as the hall's own far desks are
  float air = 0.12 + 0.3 * smoothstep(uMid.x * 0.4, uMid.y, vDist);
  gl_FragColor = vec4(mix(col, uPaper, air), 1.0);
}
`;

export function buildMidField(scene, hall, shared, { focal, narrow }){
  const reach = midReach(focal);
  const g = builder();
  // a slab, its two legs (the pedestal and the leg), a screen
  const add = (b, skip) => box(g, (b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2, (b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2, skip);
  add(PARTS.top, ['ny']);
  add(PARTS.ped, ['ny', 'py']);
  add(PARTS.leg, ['ny', 'py']);
  add(PARTS.mon, ['ny']);
  const geo = toGeometry(g, true);
  // every lattice place within the view's wedge (the eye's own travel included) from the hand-over out to the reach
  const fx = -Math.sin(YAW), fz = -Math.cos(YAW), cosW = Math.cos((64 * Math.PI) / 180);
  const r0 = 60, r1 = reach + 80;
  const ndx = Math.round(Math.sqrt(hall.districts.length));
  const desk = [], tint = [];
  const col = new THREE.Color();
  const span = Math.ceil(r1 / Math.min(H.DX, H.DZ)) + 1;
  for (let j = -span; j <= span; j++){
    for (let i = -span; i <= span; i++){
      const cx = H.X0 - (i + 0.5) * H.DX, cz = H.Z0 - (j + 0.5) * H.DZ;
      const dc = Math.hypot(cx, cz);
      if (dc < r0 - H.DX || dc > r1 + H.DX) continue;
      // the drawn hall's own district here, if there is one, so a desk keeps its colour across the hand-over
      const di = i >= 0 && j >= 0 && i < ndx && j < ndx ? j * ndx + i : -1;
      const h = Math.abs(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1;
      for (let b = 0; b < H.DN; b++){
        for (let a = 0; a < H.DN; a++){
          const x = cx + (a - (H.DN - 1) / 2) * H.PX, z = cz + (b - (H.DN - 1) / 2) * H.PZ;
          const d = Math.hypot(x, z);
          if (d < r0 || d > r1 || (x * fx + z * fz) / d < cosW) continue;
          const slug = di >= 0 ? hall.desks[di * 16 + b * 4 + a].tool : hall.desks[Math.floor(h * hall.desks.length)].tool;
          col.set(pastelOf(slug));
          desk.push(x, z, b % 2 ? -1 : 1, desk.length / 4);
          tint.push(col.r, col.g, col.b);
        }
      }
    }
  }
  geo.setAttribute('aDesk', new THREE.InstancedBufferAttribute(new Float32Array(desk), 4));
  geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(tint), 3));
  geo.instanceCount = desk.length / 4;
  const xs = hall.desks.map((d) => d.x), zs = hall.desks.map((d) => d.z);
  const pad = H.AISLE / 2 + 1.1;
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag,
    uniforms: {
      uFar: shared.uFar, uMid: shared.uMid, uTime: { value: 0 },
      uHall: { value: new THREE.Vector4(Math.min(...xs) - pad, Math.min(...zs) - pad, Math.max(...xs) + pad, Math.max(...zs) + pad) },
      uPaper: { value: new THREE.Color(0xf2ecdf) }, uLit: { value: new THREE.Color(0xfbf7ee) }, uInk: { value: new THREE.Color(0x172d63) },
      uGuide: { value: new THREE.Color(0x7ea3db) }, uVerm: { value: new THREE.Color(0xe0482b) },
    },
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 0;
  scene.add(mesh);
  shared.uMid.value.set(reach - (narrow ? 40 : 70), reach);
  return {
    count: geo.instanceCount,
    update(time){ mat.uniforms.uTime.value = time; },
  };
}
