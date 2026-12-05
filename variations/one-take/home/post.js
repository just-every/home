// One pass: MSAA scene target composited over paper with fibre, grain and a half-pixel ink spread; and, as the camera
// goes, a radial smear away from where it is heading and ink speed-lines raking out of the frame's corners (in
// reverse they rake in).
import * as THREE from 'three';

const postVert = /* glsl */ `
out vec2 vUv;
void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const postFrag = /* glsl */ `
uniform sampler2D tScene;
uniform vec2 uTexel;
uniform vec3 uPaper;
uniform float uSpread;
uniform float uSpeed;   // 0..1
uniform vec2 uFlow;     // where the camera is heading, uv
uniform float uDir;     // +1 forward, -1 in reverse
uniform float uTime;
uniform vec3 uInkC;
uniform float uGain;
uniform float uChroma;
uniform float uDpr;
in vec2 vUv;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
}
vec3 comp(vec4 s, vec3 paper){ return paper * (1.0 - s.a) + s.rgb; }
void main(){
  vec3 c = comp(texture(tScene, vUv), uPaper);
  vec2 res = 1.0 / uTexel;
  vec2 dv = vUv - uFlow;
  vec2 dpx = dv * res;
  float r = length(dpx), R = 0.5 * length(res);
  float rr = r / R;
  // the frame's corners: where the speed shows (the middle, where the eye chases the envelope, stays sharp)
  vec2 cq = abs(vUv - 0.5) * 2.0;
  float corner = smoothstep(0.12, 0.7, cq.x * cq.y);
  float smear = uSpeed * smoothstep(0.35, 0.9, rr) * mix(0.35, 1.0, corner);
  if (smear > 0.002){
    // the near world streaks away from the heading: a short radial smear, longest in the corners
    vec3 acc = c;
    for (int i = 1; i <= 6; i++) acc += comp(texture(tScene, vUv - dv * (smear * 0.016 * float(i))), uPaper);
    c = mix(c, acc / 7.0, 0.75);
  }
  vec2 o = uTexel * uSpread;
  vec3 a = comp(texture(tScene, vUv + vec2(o.x, 0.0)), uPaper);
  vec3 b = comp(texture(tScene, vUv - vec2(o.x, 0.0)), uPaper);
  vec3 d = comp(texture(tScene, vUv + vec2(0.0, o.y)), uPaper);
  vec3 e = comp(texture(tScene, vUv - vec2(0.0, o.y)), uPaper);
  vec3 mn = min(min(a, b), min(d, e));
  c = mix(c, min(c, mn), 0.45);
  // a confident print: every tone is pushed away from the paper (pale tones most, so the far hall reads as drawn
  // rather than hazed, the deep inks barely), and the colour in it is printed a little stronger
  vec3 dev = uPaper - c;
  float L = dot(dev, vec3(0.3, 0.5, 0.2));
  c = uPaper - dev * mix(uGain, 1.04, smoothstep(0.04, 0.5, L));
  float Y = dot(c, vec3(0.299, 0.587, 0.114));
  c = clamp(mix(vec3(Y), c, 1.0 + uChroma * smoothstep(0.015, 0.16, abs(L))), 0.0, 1.0);
  if (uSpeed > 0.01){
    // ink speed-lines: fine rules on rays out of the heading, each a dash that runs outward with the flight
    float ang = atan(dpx.y, dpx.x);
    // fewer, finer rays on a small screen (in CSS px), so they read as speed and never as a screen over the picture
    float n = mix(120.0, 300.0, smoothstep(420.0, 900.0, R / uDpr));
    float bin = floor((ang / 6.2831853 + 0.5) * n);
    float hb = h(vec2(bin, 7.0)), hc = h(vec2(bin, 19.0)), hd = h(vec2(bin, 31.0));
    float on = step(hb, 0.3);
    float mid = ((bin + 0.5) / n - 0.5) * 6.2831853;
    float off = abs(sin(ang - mid)) * r;                 // px from the bin's ray
    float wpx = 0.6 + 1.1 * hd;
    float line = 1.0 - smoothstep(wpx * 0.5, wpx * 0.5 + 0.9, off);
    float ph = fract(hc + uTime * uDir * (0.55 + 0.9 * hd) * (0.4 + uSpeed));
    float rc = mix(0.15, 1.35, ph) * R, len = (0.06 + 0.22 * hd) * R * (0.4 + uSpeed);
    float along = (r - rc) / len;
    float dash = smoothstep(-0.5, -0.2, along) * (1.0 - smoothstep(0.1, 0.5, along));
    float a = on * line * dash * smoothstep(0.45, 0.95, rr) * corner * smoothstep(0.05, 0.45, uSpeed);
    c = mix(c, uInkC, 0.42 * a);
  }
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
      uSpeed: { value: 0 }, uFlow: { value: new THREE.Vector2(0.5, 0.5) }, uDir: { value: 1 }, uTime: shared.uTime,
      uInkC: { value: new THREE.Vector3(0.09, 0.18, 0.4) },
      uGain: { value: 1.6 },
      uDpr: { value: 1 },
      uChroma: { value: 0.35 },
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
    flow: mat.uniforms,
    setSize(w, h, dpr = 1){
      const samples = dpr >= 1.5 ? 2 : 4;
      if (rt.samples !== samples){ rt.dispose(); rt.samples = samples; }
      rt.setSize(w, h);
      mat.uniforms.uTexel.value.set(1 / w, 1 / h);
      mat.uniforms.uDpr.value = dpr;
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
