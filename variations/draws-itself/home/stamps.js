// Each desk's tool mark, set on its top near the end of its drawing: it drops from a little above and lands standing,
// turned to the viewer like a small sign, in the mark's own colours (pale until the desk's colour arrives).
import * as THREE from 'three';
import { MARKS, MARK_COLS, MARK_ROWS } from './district-data.js';
import { STAMP, PHASE } from './desk-shape.js';
import { STATE_W } from './stroke-glsl.js';

const vert = /* glsl */ `
precision highp float;
precision highp sampler2D;
uniform sampler2D uState;
uniform vec3 uRight, uFwd;
uniform float uFocus;
uniform vec2 uFar;
varying float vOut;
varying float vFar;
attribute vec4 aDesk;   // x, z, facing, slot
attribute float aMark;
varying vec2 vUv;
varying vec4 vSt;
varying float vK;
varying float vDist;
void main(){
  int slot = int(aDesk.w + 0.5);
  vec4 st = texelFetch(uState, ivec2(slot % ${STATE_W}, slot / ${STATE_W}), 0);
  float k = clamp((st.x - ${PHASE.stamp[0].toFixed(3)}) / ${(PHASE.stamp[1] - PHASE.stamp[0]).toFixed(3)}, 0.0, 1.0);
  if (k <= 0.0){ gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  float drop = (1.0 - k) * (1.0 - k);
  float size = ${STAMP.size.toFixed(3)} * (1.0 + 0.8 * drop);
  vec3 c = vec3(aDesk.x + aDesk.z * ${STAMP.x.toFixed(3)}, 0.79 + size * 0.5 + 0.9 * drop, aDesk.y + aDesk.z * ${STAMP.z.toFixed(3)});
  vec3 w = c + (uRight * position.x + vec3(0.0, 1.0, 0.0) * position.y) * size;
  vec4 v = viewMatrix * vec4(w, 1.0);
  gl_Position = projectionMatrix * v;
  float col = mod(aMark, ${MARK_COLS}.0), row = floor(aMark / ${MARK_COLS}.0);
  vUv = vec2((col + 0.5 + position.x) / ${MARK_COLS}.0, 1.0 - (row + 0.5 - position.y) / ${MARK_ROWS}.0);
  vSt = st; vK = k; vDist = -v.z; vFar = 1.0 - smoothstep(uFar.x, uFar.y, length(c.xz - cameraPosition.xz));
  vOut = uFocus >= 0.0 && abs(floor(aDesk.w / 16.0) - uFocus) > 0.5 ? 1.0 : 0.0;
}
`;

const frag = /* glsl */ `
precision highp float;
uniform sampler2D uAtlas;
uniform vec3 uInk, uPaper;
uniform float uFocusK, uNear, uFall;
varying float vOut;
varying vec2 vUv;
varying vec4 vSt;
varying float vK;
varying float vDist;
varying float vFar;
void main(){
  vec4 m = texture(uAtlas, vUv);   // premultiplied
  if (m.a < 0.01) discard;
  vec3 own = m.rgb / m.a;
  float colour = smoothstep(0.35, 0.8, vSt.y) * (1.0 - uFocusK * vOut * 0.8);
  vec3 c = mix(mix(own, uPaper, 0.42), own, colour);
  float a = m.a * vK * vFar * exp(-max(vDist - uNear * 0.6, 0.0) / (uFall * 0.8));
  gl_FragColor = vec4(c, a);
}
`;

export function buildStamps(scene, hall, uniforms, atlas){
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const N = hall.desks.length;
  const desk = new Float32Array(N * 4), mark = new Float32Array(N);
  hall.desks.forEach((d, i) => { desk.set([d.x, d.z, d.rot ? -1 : 1, i], i * 4); mark[i] = MARKS.indexOf(d.tool); });
  geo.setAttribute('aDesk', new THREE.InstancedBufferAttribute(desk, 4));
  const markAttr = new THREE.InstancedBufferAttribute(mark, 1);
  geo.setAttribute('aMark', markAttr);
  geo.instanceCount = N;
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag,
    uniforms: {
      uState: uniforms.uState, uAtlas: { value: atlas.texture }, uNear: uniforms.uNear, uFall: uniforms.uFall,
      uInk: { value: new THREE.Color(0x172d63) }, uPaper: { value: new THREE.Color(0xf6f1e6) }, uRight: uniforms.uRight, uFwd: uniforms.uFwd,
      uFocus: uniforms.uFocus, uFocusK: uniforms.uFocusK, uFar: uniforms.uFar,
    },
    transparent: true, depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);
  const remark = (desks) => { for (const i of desks) mark[i] = MARKS.indexOf(hall.desks[i].tool); markAttr.needsUpdate = true; };
  return { mesh, remark };
}
