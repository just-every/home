// One cheap pass: MSAA scene target composited over paper with fibre, grain and a half-pixel ink spread.
import * as THREE from 'three';
import { nightGlsl } from './night-glsl.js';

const postVert = /* glsl */ `
out vec2 vUv;
void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const postFrag = /* glsl */ `
uniform float uTime;
uniform vec2 uVP;        // the drum axis's vanishing point, NDC
uniform vec2 uRes;
uniform float uCity;     // how bright the city burns (Go home lifts it a stop)
${nightGlsl}
uniform sampler2D tScene;
uniform vec2 uTexel;
uniform vec3 uPaper;
uniform float uSpread;
uniform float uRailPx;
in vec2 vUv;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
}
vec3 comp(vec4 s, vec3 paper){ return paper * (1.0 - s.a) + s.rgb; }
void main(){
  float n = nightAt(gl_FragCoord.xy);
  vec3 paperC = mix(uPaper, N_PAPER, n);
  vec3 c = comp(texture(tScene, vUv), paperC);
  vec2 o = uTexel * uSpread;
  vec3 a = comp(texture(tScene, vUv + vec2(o.x, 0.0)), paperC);
  vec3 b = comp(texture(tScene, vUv - vec2(o.x, 0.0)), paperC);
  vec3 d = comp(texture(tScene, vUv + vec2(0.0, o.y)), paperC);
  vec3 e = comp(texture(tScene, vUv - vec2(0.0, o.y)), paperC);
  // ink spreads into paper by day; at night the light lines bleed into the dark instead
  vec3 mn = mix(min(min(a, b), min(d, e)), max(max(a, b), max(d, e)), n);
  c = mix(c, mix(min(c, mn), max(c, mn), n), 0.45);
  if (n > 0.0){
    // the night sky over the far end of the hall: a warm haze where the city meets the horizon, deep ink above
    vec2 vp = (uVP * 0.5 + 0.5) * uRes;
    vec2 q = (gl_FragCoord.xy - vp) / uRes.y;
    float haze = exp(-q.y * q.y * 26.0 - q.x * q.x * 1.6) * mix(0.55, 1.0, smoothstep(-0.05, 0.05, q.y));
    c += N_HAZE * haze * 0.16 * n * (0.8 + 0.35 * uCity);
    // where the lamps have dimmed into the distance (lamps.js lampFar) the far end resolves to one small, calm point:
    // a soft warm light a few pixels across, capped well under white
    float r2 = dot(q, q);
    c += (vec3(1.0, 0.86, 0.64) * 0.5 * exp(-r2 * 9000.0) + N_HAZE * 0.1 * exp(-r2 * 700.0)) * n * (0.75 + 0.25 * uCity);
    // and the whole picture a stop brighter when the city is told it has the night to itself
    c = mix(c, c * (0.78 + 0.22 * uCity), n);
  }
  // the sweep's seam: warm light along the line where paper is turning to ink (or back)
  float seam = wipeSeam(gl_FragCoord.xy);
  c += vec3(1.0, 0.7, 0.38) * seam * 0.4;
  c = mix(c, max(c, vec3(1.0, 0.86, 0.62)), 0.3 * seam);
  // a real clearing behind the copy: whatever the scene drew there (rays, lanes, rails) settles back to the paper,
  // so a line never sits on the brightest part of the picture (the lamps, drawn after this pass, dim the same way)
  float clr = uClearAmt * clearMask(gl_FragCoord.xy, uClearRect, 120.0 * uRailPx / 1.25);
  c = mix(c, paperC, 0.8 * clr);
  vec2 px = gl_FragCoord.xy;
  float fibre = vnoise(px * vec2(0.035, 0.11)) * 0.6 + vnoise(px * vec2(0.13, 0.02)) * 0.4;
  float grain = h(px);
  c *= 0.985 + 0.02 * fibre + 0.012 * (grain - 0.5);
  pc_fragColor = vec4(c, 1.0);
}
`;

export function createPost(renderer, shared){
  // 4x MSAA at DPR 1; at DPR 1.5+ the pixels are small enough that 2x reads the same (checked on
  // DPR 2 crops) and saves about 1 ms of MSAA store and resolve at 2880x1800
  const rt = new THREE.WebGLRenderTarget(2, 2, { samples: 4, depthBuffer: true });
  const mat = new THREE.ShaderMaterial({
    vertexShader: postVert, fragmentShader: postFrag,
    uniforms: {
      tScene: { value: rt.texture }, uTexel: { value: new THREE.Vector2(1, 1) },
      uPaper: shared.uPaper, uSpread: { value: 0.5 },
      uTime: shared.uTime, uVP: shared.uVP, uRes: shared.uRes, uCity: shared.uCity,
      uWipeC: shared.uWipeC, uWipeR: shared.uWipeR, uNightAB: shared.uNightAB, uOwnLamp: shared.uOwnLamp,
      uClearRect: shared.uClearRect, uClearAmt: shared.uClearAmt, uHold: shared.uHold, uHoldRect: shared.uHoldRect, uRailPx: shared.uRailPx,
    },
    depthTest: false, depthWrite: false,
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new THREE.Mesh(geo, mat);
  quad.frustumCulled = false;
  const pscene = new THREE.Scene();
  pscene.add(quad);
  const pcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = true;

  return {
    target: rt,
    setSize(w, h, dpr = 1){
      const samples = dpr >= 1.5 ? 2 : 4;
      if (rt.samples !== samples){ rt.dispose(); rt.samples = samples; }
      rt.setSize(w, h);
      mat.uniforms.uTexel.value.set(1 / w, 1 / h);
    },
    enabled: true,
    render(scene, camera){
      if (!this.enabled){ renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(pscene, pcam);
    },
  };
}
