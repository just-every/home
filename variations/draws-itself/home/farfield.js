// Beyond the drawn hall and its middle distance (midfield.js) the company goes on: one floor-wide plane that continues
// the hall's lattice of districts from the last real desk to the horizon, so the hall never visibly ends. It is shaded, not modelled: every pixel takes the
// box-filtered share of desk blocks, aisles and rows it covers (so it cannot shimmer however far it reaches), in the
// faint ink and pastel the hall's own far desks have faded to. Out there districts are still being drawn: some are
// only construction yet, more of them the farther you look, and vermilion nibs run along their edges, one here, one
// there, all the way to the horizon.
import * as THREE from 'three';
import { H } from './hall.js';
import { TOOL_PASTEL } from './district-data.js';

const R = 12000;   // half the plane's size; it follows the eye
// the reach (metres from the eye) over which the hall's own desks fade out and the far field fades in
export const FAR_HANDOVER = [135, 205];
const f = (x) => x.toFixed(4);
// a desk block inside its district, and the desks inside a block, as fractions of their periods
const BX = (1.5 * H.PX + 1.0) / H.DX, BZ = (1.5 * H.PZ + 0.56) / H.DZ;

const vert = /* glsl */ `
varying vec3 vW;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const frag = /* glsl */ `
precision highp float;
uniform vec3 uCam;
uniform float uTime, uLive, uFocal;
uniform vec4 uHall;                // the drawn hall's floor: min x, min z, max x, max z
uniform vec2 uFar, uMid;
uniform vec3 uPaper, uGuide, uInk, uVerm;
uniform vec3 uPal[12];
uniform vec3 uPalAvg;
varying vec3 vW;

float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// the integral of a unit-period pulse that is 1 on [a, b], and its box-filtered coverage over a pixel's width w
float ip(float t, float a, float b){ return floor(t) * (b - a) + clamp(fract(t) - a, 0.0, b - a); }
float pulse(float x, float w, float a, float b){ w = max(w, 1e-4); return (ip(x + 0.5 * w, a, b) - ip(x - 0.5 * w, a, b)) / w; }

void main(){
  vec2 p = vW.xz;
  float dist = length(p - uCam.xz);
  // where the hall's own desks have faded out, and beyond its edges far off (near the eye, bare paper)
  vec2 dq = max(max(uHall.xy - p, p - uHall.zw), 0.0);
  float mask = max(smoothstep(uFar.x, uFar.y, dist), smoothstep(0.0, ${f(H.DX * 0.5)}, length(dq)) * smoothstep(uFar.x, uFar.y, dist + 40.0));
  if (mask < 0.002) discard;
  // the hall's lattice, in districts, and how many districts one pixel spans
  vec2 g = vec2((${f(H.X0)} - p.x) / ${f(H.DX)}, (${f(H.Z0)} - p.y) / ${f(H.DZ)});
  vec2 fw = fwidth(g);
  float span = max(fw.x, fw.y);
  vec2 cell = floor(g);
  // desk blocks with aisles between, desks in their block (in rows the eye looks along, so rows close up)
  float block = pulse(g.x, fw.x, ${f(0.5 - BX)}, ${f(0.5 + BX)}) * pulse(g.y, fw.y, ${f(0.5 - BZ)}, ${f(0.5 + BZ)});
  float desks = pulse(g.x * ${f(H.DX / H.PX)} + 0.5, fw.x * ${f(H.DX / H.PX)}, 0.2, 0.8);
  float cover = block * (0.72 + 0.28 * desks);
  // each district's tool colour while a district is bigger than a pixel, the hall's average beyond
  float resolve = 1.0 - smoothstep(0.35, 1.1, span);
  vec3 tint = mix(uPalAvg, uPal[int(h21(cell) * 11.99)], resolve);
  // the farther out, the more districts are still construction only: pale lines, no colour yet
  float pending = mix(0.06, 0.55, smoothstep(320.0, 3200.0, dist));
  float isPending = mix(pending, step(h21(cell + 17.3), pending), resolve);
  vec3 drawn = mix(uGuide * 0.82, mix(tint, uPaper, 0.35), 0.42);
  vec3 tone = mix(drawn, uGuide, isPending);
  // inside the middle distance there are real desks (midfield.js): the shaded field takes over only beyond them
  float beyond = smoothstep(uMid.x, uMid.y, dist);
  float ink = cover * mix(0.2, 0.36, smoothstep(300.0, 2600.0, dist)) * (1.0 - 0.55 * isPending) * beyond;
  vec3 col = mix(uPaper, tone, ink);
  // nibs at work: laid out by where they fall on the screen (bearing and depth below the horizon, in pixels), so they
  // are as easy to see at the horizon as near the hall. Now and then, in a cell, a short dash of wet vermilion runs
  // along a desk row, holds a moment and dries back into the drawing
  vec2 rel = p - uCam.xz;
  vec2 sp = vec2(atan(rel.x, rel.y) * uFocal, uCam.y / max(dist, 1.0) * uFocal);
  // the far districts read as a stipple of desks, smaller toward the horizon, as the hall's own far rows do
  vec2 st1 = floor(sp / vec2(5.0, 1.6)), st2 = floor(sp / vec2(11.0, 3.2));
  float grain = (h21(st1 + 31.0) - 0.5) * 0.7 + (h21(st2 + 57.0) - 0.5) * 0.5;
  col = mix(col, mix(uPaper, uGuide * 0.8, 0.5), grain * ink * 0.9 * smoothstep(1.0, 6.0, sp.y));
  vec2 cs = vec2(46.0, 8.0);
  vec2 sc = floor(sp / cs), lc = sp - sc * cs;
  float period = 2.6 + 3.4 * h21(sc + 3.1);
  float ph = fract(uTime / period + h21(sc * 1.37 + 11.0));
  float on = step(h21(sc * 2.11 + 5.0), 0.16 * uLive) * smoothstep(1.5, 4.0, sp.y) * beyond;
  float grow = clamp(ph / 0.24, 0.0, 1.0);
  vec2 at = vec2(3.0 + 26.0 * h21(sc + 4.2), 2.0 + 4.0 * h21(sc + 9.7));
  // nearer the horizon a dash is shorter and finer
  float near = smoothstep(2.0, 40.0, sp.y);
  float x1 = at.x + mix(6.0, 16.0, near) * grow;
  vec2 d = vec2(max(max(at.x - lc.x, lc.x - x1), 0.0), lc.y - at.y);
  float dash = 1.0 - smoothstep(mix(0.3, 0.5, near), mix(0.95, 1.2, near), length(d));
  float head = 1.0 - smoothstep(0.7, 1.9, length(vec2(lc.x - x1, d.y)));
  float live = on * step(ph, 0.55);
  float wet = 1.0 - smoothstep(0.24, 0.55, ph);
  col = mix(col, mix(uGuide * 0.7, uVerm, wet), dash * live * mix(0.5, 0.95, wet));
  col = mix(col, uVerm, head * on * step(ph, 0.24));
  gl_FragColor = vec4(col, mask);
}
`;

export function buildFarField(scene, hall, shared){
  const xs = hall.desks.map((d) => d.x), zs = hall.desks.map((d) => d.z);
  const pad = H.AISLE / 2 + 1.1;
  const pal = [...new Set(Object.values(TOOL_PASTEL))].slice(0, 12).map((h) => new THREE.Color(h));
  const avg = pal.reduce((a, c) => a.add(c), new THREE.Color(0, 0, 0)).multiplyScalar(1 / pal.length);
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag,
    uniforms: {
      uFar: shared.uFar, uMid: shared.uMid, uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uLive: { value: 0.5 }, uFocal: { value: 560 },
      uHall: { value: new THREE.Vector4(Math.min(...xs) - pad, Math.min(...zs) - pad, Math.max(...xs) + pad, Math.max(...zs) + pad) },
      uPaper: { value: new THREE.Color(0xf2ecdf) }, uGuide: { value: new THREE.Color(0x7ea3db) }, uInk: { value: new THREE.Color(0x172d63) },
      uVerm: { value: new THREE.Color(0xe0482b) }, uPal: { value: pal }, uPalAvg: { value: avg },
    },
    // drawn over the opaque desk faces it meets far off (they have faded to paper there), under every line
    transparent: true, depthWrite: false, depthTest: false,
  });
  const geo = new THREE.PlaneGeometry(2 * R, 2 * R);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  scene.add(mesh);
  return {
    // follow the eye; live: how busy the far nibs are (the never-stops view is busiest)
    update(camera, time, live, focal){
      mat.uniforms.uFocal.value = focal;
      mesh.position.set(camera.position.x, 0, camera.position.z);
      mat.uniforms.uCam.value.copy(camera.position);
      mat.uniforms.uTime.value = time;
      mat.uniforms.uLive.value = live;
    },
  };
}
