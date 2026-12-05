import * as THREE from 'three';
import { PAPER, TILE, ATLAS, FAR_FADE } from './config.js';
import { STATE_GLSL } from './state-glsl.js';
import { TWIST_GLSL } from './twist.js';
import { WAITING } from './atlas.js';

export const shared = {   // uniforms every tile material reads
  uTime: { value: 0 },
  uWipe: { value: -1e4 },
  uWipeO: { value: new THREE.Vector2(0, 0) },
  uFog: { value: new THREE.Vector2(30, 260) },
};

const VERT = /* glsl */`
${STATE_GLSL}
${TWIST_GLSL}
varying vec2 vUv; varying float vDone; varying float vMark; varying vec3 vN; varying vec3 vV; varying float vDepth; varying float vNz; varying float vLean;
void main() {
  float a = leanOf();
  float s = iPS.z;
  vec3 piv = vec3(0.0, 0.0, -${(TILE.T / 2).toFixed(4)} * s);
  vec3 q = position * s - piv;
  float c = cos(a), sn = sin(a);
  vec3 r = vec3(q.x, q.y * c + q.z * sn, -q.y * sn + q.z * c) + piv;
  vec3 nn = vec3(normal.x, normal.y * c + normal.z * sn, -normal.y * sn + normal.z * c);
  float k = a / AE;
  float yaw = iSD.x + (iSD.y - 0.5) * 0.16 * smoothstep(0.0, 1.0, k);
  float cy = cos(yaw), sy = sin(yaw);
  vec3 w = vec3(r.x * cy + r.z * sy, r.y, -r.x * sy + r.z * cy) + vec3(iPS.x, 0.0, iPS.y);
  vec3 n = vec3(nn.x * cy + nn.z * sy, nn.y, -nn.x * sy + nn.z * cy);
  // the curve toward the horizon turns the tile and its normal together
  vec2 tw = twistXZ(w.xz);
  vec2 t1 = twistXZ(w.xz + n.xz * 0.01) - tw;
  w.xz = tw;
  w.y -= dropAt(tw);
  n = vec3(t1.x * 100.0, n.y, t1.y * 100.0);
  vN = n;
  vV = cameraPosition - w;
  vec4 mv = viewMatrix * vec4(w, 1.0);
  vDepth = -mv.z;
  vUv = uv; vMark = iPS.w; vNz = normal.z;
  vDone = smoothstep(0.18, 0.7, k); vLean = k;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */`
uniform sampler2D uAtlas; uniform vec3 uPaper; uniform vec3 uStock; uniform vec3 uStockWait; uniform vec3 uInk; uniform vec2 uFog; uniform vec3 uLight; uniform float uFarFade;
varying vec2 vUv; varying float vDone; varying float vMark; varying vec3 vN; varying vec3 vV; varying float vDepth; varying float vNz; varying float vLean;
vec2 cellUv(float row, float col, vec2 uv) {
  uv = clamp(uv, 0.004, 0.996);
  return vec2((col + uv.x) / ${ATLAS.cols}.0, (${ATLAS.rows - 1}.0 - row + uv.y) / ${ATLAS.rows}.0);
}
void main() {
  vec3 n = normalize(vN), v = normalize(vV);
  float lam = clamp(dot(n, uLight), 0.0, 1.0);
  float f = smoothstep(uFog.x, uFog.y, vDepth);
  vec3 c;
  if (vNz > 0.97) {
    // the printed face
    float col = mod(vMark, ${ATLAS.cols}.0), row = floor(vMark / ${ATLAS.cols}.0);
    float blur = smoothstep(uFog.x, uFog.y, vDepth) * 0.8;   // a touch softer far off, never a smear
    vec3 rest = texture2D(uAtlas, cellUv(row, col, vUv), blur).rgb;
    vec3 done = texture2D(uAtlas, cellUv(row + ${ATLAS.restRows}.0, col, vUv), blur).rgb;
    c = mix(rest, done, vDone);
    float ao = 1.0 - 0.13 * (1.0 - smoothstep(0.0, 0.16, vUv.y)) * (1.0 - vLean);   // darker where it meets the paper
    c *= (0.92 + 0.09 * lam) * ao;
  } else {
    // card stock: the bevel catches the light, the sides fall to shade, a grazing edge darkens toward ink like a drawn line
    vec3 stock = abs(vMark - ${WAITING}.0) < 0.5 ? uStockWait : uStock;
    float back = step(vNz, -0.97);
    c = stock * (0.7 + 0.34 * lam) * mix(1.0, 0.92, back);
    float graze = 1.0 - abs(dot(n, v));
    c = mix(c, uInk, 0.42 * graze * graze * graze * (1.0 - f));
  }
  c = mix(c, uPaper, f * uFarFade);
  gl_FragColor = linearToOutputTexel(vec4(c, 1.0));
}`;

export function makeTileMaterial(atlas, twist = 0) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: {
      ...shared,
      uTwist: { value: twist },
      uFarFade: { value: twist ? FAR_FADE : 1 },
      uAtlas: { value: atlas },
      uPaper: { value: new THREE.Color(PAPER) },
      uStock: { value: new THREE.Color(0xf1e9d8) },
      uStockWait: { value: new THREE.Color(0xc23a1f) },
      uInk: { value: new THREE.Color(0x14306a) },
      uLight: { value: new THREE.Vector3(-0.35, 0.8, 0.5).normalize() },
    },
  });
}
