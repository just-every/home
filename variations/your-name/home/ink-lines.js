// INK_LINES: the site's line drawing for the page figures (kit/gl/ink.js), as a self-contained GLSL chunk any three.js
// ShaderMaterial can paste into its fragment shader (WebGL2 / GLSL 3, it uses dFdx/dFdy). The homepage scene itself
// draws with the world contour field in contours.js; both make tone the same way, from one family of lines whose
// alternate ridges thin away as a surface recedes.
//
//   import { INK_LINES } from '/home/inkfrag.js';
//   fragmentShader: `${INK_LINES}
//     ... void main(){ float ink = inkSurface(p, dir, tone, INK_CONTOUR); gl_FragColor = vec4(mix(paper, inkColour, ink), 1.0); }`
//   uniforms: { uPitch: { value: 3.6 * devicePixelRatio } }
//
// Uniform   uPitch  device px between neighbouring lines on screen.
// Inputs    p     a 2D coordinate across the surface, in metres, fixed to the object (never to the screen).
//           dir   unit vector across the lines in p's plane (the lines run at right angles to it).
//           tone  0 = solid ink .. 1 = bare paper, made by line weight only: one family of lines, never a crossing set.
//           style a vec4 meander (amp1, len1, amp2, len2) in p's units: two octaves of smooth noise bend the lines.
//                 INK_CONTOUR  waves and the odd loop, spacing that opens and closes
// Returns   ink coverage 0..1, box-filtered per pixel; the pitch is picked per pixel from the screen derivatives and
//           morphs between octaves at constant tone, so the look holds from close up to the far distance without moire.
// Lower level: inkFlow(p, dir, style) gives the bent phase, inkFamily(phase, base, width, pitchMul) draws it,
// inkWidth(tone, 1.0) maps tone to line width.
export const INK_LINES = /* glsl */ `
uniform float uPitch;       // device px between lines
#ifndef INK_MIN_PX
#define INK_MIN_PX 3.0      // never closer than this (device px): below it lines beat against the pixel rows
#endif
float inkStripeInt(float u, float w){ return floor(u) * w + min(fract(u), w); }
// a row of ink stripes of width w (fraction of the period) at integer u, box-filtered over f periods
float inkStripes(float x, float w, float f){
  float u = x + 0.5 * w;
  return (inkStripeInt(u + 0.5 * f, w) - inkStripeInt(u - 0.5 * f, w)) / f;
}
// one family of lines: the level sets of phase. The octave (a power-of-two spacing in phase units) is picked from the
// screen derivatives of base and phase together (their geometric mean); across an octave every other line thins away
// while its neighbours thicken, at constant tone. Lines close to the pixel rows get a wider filter.
float inkFamily(float phase, float base, float w, float pitchMul){
  if (w <= 0.002) return 0.0;
  vec2 gp = abs(vec2(dFdx(phase), dFdy(phase)));
  vec2 gb = abs(vec2(dFdx(base), dFdy(base)));
  float fp = max(gp.x + gp.y, 1e-7), fb = max(gb.x + gb.y, 1e-7);
  float al = min(gp.x, gp.y) / max(max(gp.x, gp.y), 1e-9);
  float filt = mix(2.1, 1.5, smoothstep(0.06, 0.3, al));
  float lv = log2(sqrt(fb * fp) * max(uPitch * pitchMul, INK_MIN_PX));
  float lo = floor(lv);
  float f = smoothstep(0.0, 1.0, lv - lo);
  float p2 = exp2(lo + 1.0);
  float u = phase / p2;
  float fu = filt * fp / p2;
  return inkStripes(u, w * (1.0 + f) * 0.5, fu) + inkStripes(u + 0.5, w * (1.0 - f) * 0.5, fu);
}
// tone (0 ink .. 1 paper) to line width, from one family. xh < 1 keeps dark tones a little lighter.
float inkWidth(float t, float xh){
  float w1 = clamp(0.5 * (1.0 - t), 0.0, 0.48);
  float w2 = 0.42 * clamp((0.5 - t) / 0.5, 0.0, 1.0) * xh;
  float w3 = 0.42 * clamp((0.11 - t) / 0.11, 0.0, 1.0) * xh;
  return min(1.0 - (1.0 - w1) * (1.0 - w2) * (1.0 - w3), 0.86);
}
// smooth gradient noise, about -1..1
vec2 inkHash2(vec2 p){
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy) * 2.0 - 1.0;
}
float inkNoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(inkHash2(i), f), b = dot(inkHash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(inkHash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)), d = dot(inkHash2(i + 1.0), f - 1.0);
  return 1.6 * mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
const vec4 INK_CONTOUR = vec4(0.08, 0.6, 0.0, 1.0);
// the bent phase: straight lines across dir, displaced by two octaves of noise (style: amp1, len1, amp2, len2)
float inkFlow(vec2 p, vec2 dir, vec4 m){
  float ph = dot(p, dir);
  if (m.x > 0.0) ph += m.x * inkNoise(p / m.y);
  if (m.z > 0.0) ph += m.z * inkNoise(p / m.w + vec2(17.3, -9.1));
  return ph;
}
float inkSurface(vec2 p, vec2 dir, float tone, vec4 style){
  return inkFamily(inkFlow(p, dir, style), dot(p, dir), inkWidth(tone, 1.0), 1.0);
}
`;
