// The paper the tiles stand on, and their soft shadows.
import * as THREE from 'three';
import { PAPER, TILE } from './config.js';
import { STATE_GLSL } from './state-glsl.js';
import { shared } from './tile-material.js';
import { TWIST_GLSL } from './twist.js';

// The floor bends away with the field (dropAt), and darkens a breath where it turns from view, so the far field ends
// on a clean drawn horizon line rather than in haze.
const FLOOR_V = /* glsl */`
${TWIST_GLSL}
varying vec3 vW; varying float vD; varying float vGraze;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  float d0 = dropAt(w.xz);
  vec2 g = vec2(dropAt(w.xz + vec2(0.5, 0.0)) - d0, dropAt(w.xz + vec2(0.0, 0.5)) - d0) / 0.5;
  vec3 n = normalize(vec3(g.x, 1.0, g.y));
  w.y -= d0;
  vW = w.xyz;
  vGraze = dot(n, normalize(cameraPosition - w.xyz));
  vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv;
}`;
const FLOOR_F = /* glsl */`
uniform vec3 uPaper; uniform vec2 uFog; uniform vec3 uInk;
varying vec3 vW; varying float vD; varying float vGraze;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  float g = h(floor(vW.xz * 22.0)) - 0.5;
  float v = 1.0 + g * 0.022;
  float f = smoothstep(uFog.x, uFog.y, vD);
  vec3 c = mix(uPaper * v, uPaper, f);
  float turn = 1.0 - smoothstep(0.0, 0.05, vGraze);          // the ground turning from view at the crest
  float line = 1.0 - smoothstep(0.0, 0.006, vGraze);         // and the crest itself, a fine ink line
  c = mix(c, c * 0.955, turn);
  c = mix(c, uInk, line * 0.32);
  gl_FragColor = linearToOutputTexel(vec4(c, 1.0));
}`;

export function makeFloor() {
  const m = new THREE.ShaderMaterial({ vertexShader: FLOOR_V, fragmentShader: FLOOR_F,
    uniforms: { uPaper: { value: new THREE.Color(PAPER) }, uFog: shared.uFog, uTwist: { value: 1 }, uInk: { value: new THREE.Color(0x14306a) } } });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600, 400, 400).rotateX(-Math.PI / 2), m);
  mesh.position.set(0, -0.002, -300);
  mesh.frustumCulled = false;
  return mesh;
}

// Each tile's shadow: a soft cast shadow away from the light that swings under the tile as it falls, and a tight
// contact shadow where the card meets the paper (its base when standing, its whole length when lying).
const { W, H, T } = TILE;
const SH_V = /* glsl */`
${STATE_GLSL}
${TWIST_GLSL}
varying float vD; varying float vK; varying vec2 vAL; varying vec2 vLoc; varying float vLen; varying float vWid; varying float vSa;
void main() {
  float a = leanOf();
  float k = a / AE;
  float s = iPS.z;
  vec2 dir = normalize(mix(normalize(vec2(0.62, -0.78)), vec2(0.0, -1.0), k));
  float len = mix(${H.toFixed(3)} * 0.62, ${H.toFixed(3)} * cos(a) + 0.06, k);
  float wid = ${W.toFixed(3)} * 1.12 + 0.1;
  vec2 side = vec2(-dir.y, dir.x);
  float back = 0.22, ahead = max(len, ${H.toFixed(3)} * sin(a) + ${T.toFixed(3)}) + 0.18;   // room for the cast shadow and the footprint
  vec2 p = position.xz;                    // plane in [-0.5, 0.5]
  float al = mix(-back, ahead, 0.5 - p.y), lt = p.x * wid * 1.3;
  vec2 xz = iPS.xy + (dir * al + side * lt) * s;
  vec2 d = (xz - iPS.xy) / s;
  float cy = cos(iSD.x), sy = sin(iSD.x);
  vLoc = vec2(d.x * cy - d.y * sy, d.x * sy + d.y * cy);   // in the tile's own frame: x across, y out of its face
  vAL = vec2(al, lt); vLen = len; vWid = wid; vK = k; vSa = sin(a);
  vec2 tw = twistXZ(xz);
  vec4 mv = viewMatrix * vec4(tw.x, 0.004 - dropAt(tw), tw.y, 1.0);
  vD = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const SH_F = /* glsl */`
uniform vec2 uFog; uniform vec3 uInk;
varying float vD; varying float vK; varying vec2 vAL; varying vec2 vLoc; varying float vLen; varying float vWid; varying float vSa;
float box(vec2 p, vec2 c, vec2 h, float r) { vec2 q = abs(p - c) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main() {
  // cast: dark near the tile, softening toward its tip and its sides
  float along = smoothstep(-0.12, 0.16, vAL.x) * (1.0 - smoothstep(vLen * 0.4, vLen + 0.14, vAL.x));
  float across = 1.0 - smoothstep(vWid * 0.2, vWid * 0.64, abs(vAL.y));
  float castA = along * across * mix(0.3, 0.36, vK);
  // contact: the footprint of the card on the paper, soft-edged, strongest at the base it pivots on
  float hz = 0.5 * (${T.toFixed(3)} + ${H.toFixed(3)} * vSa);
  float sd = box(vLoc, vec2(0.0, ${(T / 2).toFixed(3)} - hz), vec2(${(W / 2).toFixed(3)}, hz), 0.06);
  float base = mix(1.0, 0.5, clamp((-vLoc.y - ${(T / 2).toFixed(3)}) / ${H.toFixed(3)}, 0.0, 1.0));
  float contact = (1.0 - smoothstep(-0.02, mix(0.07, 0.12, vK), sd)) * base * 0.5;
  float a = 1.0 - (1.0 - castA) * (1.0 - contact);
  a *= 1.0 - smoothstep(uFog.x, uFog.y, vD);
  gl_FragColor = vec4(uInk, a);
}`;

export function makeShadowMaterial(twist = 0) {
  return new THREE.ShaderMaterial({
    vertexShader: SH_V, fragmentShader: SH_F, transparent: true, depthWrite: false,
    uniforms: { ...shared, uTwist: { value: twist }, uInk: { value: new THREE.Color(0x3a4468) } },
  });
}
