// One cheap pass: MSAA scene target composited over paper with fibre, grain and a half-pixel ink spread.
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
uniform float uFlash;   // everything handed over: the white hit (0..1)
in vec2 vUv;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
}
vec3 comp(vec4 s, vec3 paper){ return paper * (1.0 - s.a) + s.rgb; }
void main(){
  vec3 c = comp(texture(tScene, vUv), uPaper);
  vec2 o = uTexel * uSpread;
  vec3 a = comp(texture(tScene, vUv + vec2(o.x, 0.0)), uPaper);
  vec3 b = comp(texture(tScene, vUv - vec2(o.x, 0.0)), uPaper);
  vec3 d = comp(texture(tScene, vUv + vec2(0.0, o.y)), uPaper);
  vec3 e = comp(texture(tScene, vUv - vec2(0.0, o.y)), uPaper);
  vec3 mn = min(min(a, b), min(d, e));
  c = mix(c, min(c, mn), 0.45);
  vec2 px = gl_FragCoord.xy;
  float fibre = vnoise(px * vec2(0.035, 0.11)) * 0.6 + vnoise(px * vec2(0.13, 0.02)) * 0.4;
  float grain = h(px);
  c *= 0.985 + 0.02 * fibre + 0.012 * (grain - 0.5);
  // everything handed over: a white-hot hit across the whole frame, brightest low in the middle where it starts
  float fl = uFlash * (1.0 - 0.45 * length((vUv - vec2(0.55, 0.12)) * vec2(1.0, 1.3)));
  c = mix(c, vec3(1.0, 0.985, 0.93), clamp(fl, 0.0, 1.0));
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
      uPaper: shared.uPaper, uSpread: { value: 0.5 }, uFlash: { value: 0 },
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
    flash(v){ mat.uniforms.uFlash.value = v; },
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
