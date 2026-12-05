// The desks' faces: paper that hides the lines behind a desk once its outline is drawn, and the colour that floods
// across it last (the tool's own pastel, poured from one corner with a wet edge). The monitor's face fills with a
// small drawn screen when the colour arrives.
import * as THREE from 'three';
import { builder, box, toGeometry } from './geometry.js';
import { PARTS, PHASE } from './desk-shape.js';
import { STATE_W } from './stroke-glsl.js';
import { pastelOf } from './hall.js';
import { IGN } from './midfield.js';

const vert = /* glsl */ `
precision highp float;
precision highp sampler2D;
uniform sampler2D uState;
attribute vec4 aDesk;   // x, z, facing (+1 / -1), slot
attribute vec3 aTint;
attribute float aPart;  // 0 slab, 1 pedestal, 2 leg, 3 monitor, 4 stand
varying vec3 vLocal;
varying vec3 vN;
varying vec2 vUv;
varying vec4 vSt;
varying vec3 vTint;
varying float vPart;
varying float vDist;
varying float vFz;
varying float vOut;
varying float vFarD;
uniform float uFocus;
void main(){
  int slot = int(aDesk.w + 0.5);
  vec4 st = texelFetch(uState, ivec2(slot % ${STATE_W}, slot / ${STATE_W}), 0);
  if (st.x < ${PHASE.solid.toFixed(3)}){ gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  vec3 w = vec3(aDesk.x + aDesk.z * position.x, position.y, aDesk.y + aDesk.z * position.z);
  vec4 v = viewMatrix * vec4(w, 1.0);
  gl_Position = projectionMatrix * v;
  vFarD = length(aDesk.xy - cameraPosition.xz);
  vLocal = position; vN = normal * vec3(aDesk.z, 1.0, aDesk.z); vUv = uv;
  vSt = st; vTint = aTint; vPart = aPart; vDist = -v.z; vFz = normal.z;
  vOut = uFocus >= 0.0 && abs(floor(aDesk.w / 16.0) - uFocus) > 0.5 ? 1.0 : 0.0;
}
`;

const frag = /* glsl */ `
precision highp float;
uniform vec3 uPaper, uLit, uInk;
uniform float uFade, uFocus, uFocusK, uNear, uFall;
uniform vec2 uFar;
varying float vOut;
varying float vFarD;
${IGN}
varying vec3 vLocal;
varying vec3 vN;
varying vec2 vUv;
varying vec4 vSt;
varying vec3 vTint;
varying float vPart;
varying float vDist;
varying float vFz;
void main(){
  // far off the faces give way, pixel by pixel, to the middle distance's desks (midfield.js)
  if (ign(gl_FragCoord.xy) < smoothstep(uFar.x, uFar.y, vFarD)) discard;
  // faces: the top lit, the two side families a step and two steps down (the hatching carries the rest)
  vec3 n = normalize(vN);
  float shade = n.y > 0.5 ? 1.0 : abs(n.x) > 0.5 ? 0.955 : 0.925;
  vec3 base = uLit * shade;
  // the colour pours from the desk's front-right corner across the desk
  float c = vSt.y;
  float front = (1.0 - (vLocal.x + 1.0) * 0.5) * 0.55 + (1.0 - (vLocal.z + 0.6) / 1.2) * 0.45 + vLocal.y * 0.12;
  float reach = c * 1.35 - 0.1;
  float filled = smoothstep(front - 0.02, front + 0.02, reach);
  float edge = filled * (1.0 - smoothstep(0.0, 0.08, reach - front)) * step(c, 0.999);
  vec3 tint = mix(mix(vTint, vec3(1.0), 0.04), vTint * 0.84, edge * 0.8);
  vec3 col = mix(base, tint * shade, filled * (n.y > 0.5 ? 0.92 : 0.66));
  // the monitor's face: a small screen, drawn once the colour arrives
  if (vPart > 2.5 && vPart < 3.5 && vFz > 0.5){
    vec2 u = vUv;
    vec3 scr = mix(uPaper, vec3(1.0), 0.6);
    float bar = step(0.8, u.y);
    float side = step(u.x, 0.26);
    float rows = step(0.5, fract(u.y * 7.0)) * step(0.34, u.x) * step(u.x, 0.9) * step(u.y, 0.72) * step(0.12, u.y);
    scr = mix(scr, vTint, max(bar, side * 0.6));
    scr = mix(scr, uInk, rows * 0.28);
    col = mix(col, scr, filled);
  }
  // wet ink near the pen: the face darkens a touch where the cursor is
  col *= 1.0 - 0.05 * vSt.z;
  // a chip's district is the one in colour: the rest of the hall steps back toward paper
  col = mix(col, mix(base, uPaper, 0.35), uFocusK * vOut * 0.78);
  float fog = 1.0 - exp(-max(vDist - uNear, 0.0) / (uFall * 1.2));
  gl_FragColor = vec4(mix(col, uPaper, fog), 1.0);
}
`;

export function buildSolids(scene, hall, uniforms){
  const g = builder();
  const parts = [];
  const add = (b, id, skip) => {
    const n0 = g.pos.length / 3;
    box(g, (b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2, (b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2, skip);
    for (let i = n0; i < g.pos.length / 3; i++) parts.push(id);
  };
  add(PARTS.top, 0, []);
  add(PARTS.ped, 1, ['ny', 'py']);
  add(PARTS.leg, 2, ['ny', 'py']);
  add(PARTS.mon, 3, []);
  add(PARTS.stand, 4, ['ny', 'py']);
  const geo = toGeometry(g, true);
  geo.setAttribute('aPart', new THREE.Float32BufferAttribute(parts, 1));
  const N = hall.desks.length;
  const desk = new Float32Array(N * 4), tint = new Float32Array(N * 3);
  const col = new THREE.Color();
  hall.desks.forEach((d, i) => {
    desk.set([d.x, d.z, d.rot ? -1 : 1, i], i * 4);
    col.set(pastelOf(d.tool));
    tint.set([col.r, col.g, col.b], i * 3);
  });
  geo.setAttribute('aDesk', new THREE.InstancedBufferAttribute(desk, 4));
  const tintAttr = new THREE.InstancedBufferAttribute(tint, 3);
  geo.setAttribute('aTint', tintAttr);
  geo.instanceCount = N;
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag,
    uniforms: {
      uState: uniforms.uState, uFar: uniforms.uFar, uNear: uniforms.uNear, uFall: uniforms.uFall, uFocus: uniforms.uFocus, uFocusK: uniforms.uFocusK,
      uPaper: { value: new THREE.Color(0xf2ecdf) }, uLit: { value: new THREE.Color(0xfbf7ee) }, uInk: { value: new THREE.Color(0x172d63) },
    },
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 0;
  scene.add(mesh);
  // a district changes tool (a chip): repaint its desks' tint
  const retint = (desks, hex) => {
    for (const i of desks){ col.set(hex || pastelOf(hall.desks[i].tool)); tint.set([col.r, col.g, col.b], i * 3); }
    tintAttr.needsUpdate = true;
  };
  return { mesh, retint };
}
