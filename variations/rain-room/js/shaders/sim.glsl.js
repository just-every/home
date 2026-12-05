// One step of every slip's motion, a texel each. A slip falls at its own speed through a potential flow: every dry
// ellipse is a body in the stream (exact flow round an ellipse, by the Joukowski map of the flow round a circle), so
// the rain fans apart above it, sweeps down both sides in long curves and rejoins below. A moving ellipse pushes the
// air ahead of it. Neighbouring slips travel together; the whole curtain sways in slow gusts.
import { CIRCLES } from '../config.js';

export const SIM_VERT = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const SIM_FRAG = /* glsl */`
precision highp float;
#define N ${CIRCLES}
uniform sampler2D uState, uP0, uP1;
uniform float uDt, uTime, uSeed, uSpread;   // uSpread: how far a slip may wander off its column, high up
uniform vec4 uC[N];      // x, y, horizontal semi-axis, leak amount (0 = sealed)
uniform vec2 uB[N];      // each body's own velocity
uniform float uK[N];     // vertical semi-axis over horizontal
uniform vec4 uLeak;      // x of up to three gaps in the roof and their half width
varying vec2 vUv;

float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float bump(float x, float c, float w){ float d = abs(x - c) / w; return 1.0 - smoothstep(0.55, 1.0, d); }
vec2 cmul(vec2 a, vec2 b){ return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec2 cdiv(vec2 a, vec2 b){ return vec2(a.x * b.x + a.y * b.y, a.y * b.x - a.x * b.y) / dot(b, b); }
vec2 csqrt(vec2 z){ float r = length(z); return vec2(sqrt(max(0.0, (r + z.x) * 0.5)), (z.y < 0.0 ? -1.0 : 1.0) * sqrt(max(0.0, (r - z.x) * 0.5))); }

// the stream's change round an ellipse of semi-axes a, b for a far-field stream W (relative to the body)
vec2 ellipseFlow(vec2 d, float a, float b, vec2 W){
  float r0 = 0.5 * (a + b), c2 = 0.25 * (a * a - b * b);
  vec2 zz = cmul(d, d) - vec2(4.0 * c2, 0.0);
  vec2 s = csqrt(zz);
  vec2 z1 = 0.5 * (d + s), z2 = 0.5 * (d - s);
  vec2 zeta = dot(z1, z1) >= dot(z2, z2) ? z1 : z2;
  vec2 z2c = cmul(zeta, zeta);
  vec2 dw = vec2(W.x, -W.y) - cdiv(W * r0 * r0, z2c);
  vec2 f = vec2(1.0, 0.0) - cdiv(vec2(c2, 0.0), z2c);
  vec2 v = cdiv(dw, f);
  return vec2(v.x, -v.y) - W;
}

float leakOf(int k, float x){
  return k == N - 1 ? 1.0 - uC[k].w * max(bump(x, uLeak.x, uLeak.w), max(bump(x, uLeak.y, uLeak.w), bump(x, uLeak.z, uLeak.w))) : 1.0;
}

void main(){
  vec4 s = texture2D(uState, vUv), a = texture2D(uP0, vUv), b = texture2D(uP1, vUv);
  vec2 pos = s.xy, vel = s.zw;
  float landX = a.x, landY = a.y, speed = a.z, ph = a.w;
  float deskCx = b.x, rs = b.y, slant = b.w;
  float fr = 1.1 + 1.6 * fract(ph * 13.7);
  vec2 v0 = vec2(slant * speed, speed);
  float side = hash(vUv * 3.7) > 0.5 ? 1.0 : -1.0;

  vec2 ptb = vec2(0.0);
  float nearest = 1e4;
  for (int k = 0; k < N; k++){
    float A = uC[k].z;
    if (A < 1.0) continue;
    float B = max(A * uK[k], 1.0);
    vec2 d = pos - uC[k].xy;
    float e = length(vec2(d.x / A, d.y / B));
    vec2 de = e < 1.001 ? d / max(e, 1e-3) * 1.001 : d;
    float m = leakOf(k, pos.x);
    vec2 p = ellipseFlow(de, A, B, v0 - uB[k]);
    vec2 n = normalize(vec2(de.x / (A * A), de.y / (B * B)));
    float q = 1.0 / max(e, 1.0);
    p += side * 0.3 * speed * q * q * vec2(-n.y, n.x);
    ptb += p * m;
    nearest = min(nearest, e - 1.0);
  }

  // the rain's own life: a little flutter, and slow broad gusts that sway the whole curtain together
  vec2 vt = v0 + ptb;
  float t = uTime;
  vt.x += sin(t * fr + ph * 6.283) * 0.03 * speed;
  vt.x += 26.0 * sin(t * 0.11 + pos.y * 0.0022 + pos.x * 0.0007) + 14.0 * sin(t * 0.07 - pos.y * 0.0013 + 1.7) + 8.0 * sin(t * 0.19 + pos.x * 0.0021);
  vt.y += 6.0 * sin(t * 0.13 + pos.x * 0.002);
  // rain through a gap in the roof pours: under the roof it falls half again as fast, so the leak shows at once
  if (uC[N - 1].z > 1.0 && uC[N - 1].w > 0.0){
    vec2 dr = pos - uC[N - 1].xy;
    float er = length(vec2(dr.x / uC[N - 1].z, dr.y / max(uC[N - 1].z * uK[N - 1], 1.0)));
    vt.y += speed * 0.6 * (1.0 - leakOf(N - 1, pos.x)) * smoothstep(1.1, 0.9, er);
  }

  // back to its own column once clear of the bodies, and a nudge into the tray as it lands
  // high up a slip wanders off its desk's column (so no lane of empty air hangs over the aisle), and it closes in on
  // its desk as it comes down
  float drift = (fract(ph * 7.31) - 0.5) * uSpread * smoothstep(0.15, 0.85, (landY - pos.y) / max(landY, 1.0));
  float lineX = landX - slant * (landY - pos.y) + drift;
  float clear = smoothstep(0.25, 1.6, nearest);
  vt.x += (lineX - pos.x) * 1.8 * clear;   // quick enough that a clearing closes within a second once its circle has gone
  float rem = landY - pos.y;
  float tray = smoothstep(52.0 * rs, 0.0, rem);
  vt.x += clamp((deskCx - pos.x) * 4.0, -80.0 * rs, 80.0 * rs) * tray;

  float kk = 1.0 - exp(-uDt / 0.3);
  vel += (vt - vel) * kk;
  pos += vel * uDt;

  // the dry ellipses are solid to the rain: whatever the step carried inside goes back to the rim
  for (int j = 0; j < N; j++){
    float A = uC[j].z;
    if (A < 1.0) continue;
    if (leakOf(j, pos.x) < 0.5) continue;
    float B = max(A * uK[j], 1.0);
    vec2 d = pos - uC[j].xy;
    float e = length(vec2(d.x / A, d.y / B));
    if (e < 1.0){
      vec2 dd = e > 1e-3 ? d / e : vec2(0.0, -B);
      pos = uC[j].xy + dd;
      vec2 n = normalize(vec2(dd.x / (A * A), dd.y / (B * B)));
      float vn = dot(vel, n);
      if (vn < 0.0) vel -= vn * n;
    }
  }

  // caught: it has gone into the tray, so a new one starts at the top of its column
  if (pos.y > landY + 20.0 * rs + 4.0){
    float r1 = hash(vUv + uSeed), r2 = hash(vUv * 1.7 + uSeed * 3.1);
    pos.y = -14.0 - r1 * 90.0;
    pos.x = landX - slant * (landY - pos.y) + (fract(ph * 7.31) - 0.5) * uSpread + (r2 - 0.5) * 6.0;
    vel = v0;
  }
  gl_FragColor = vec4(pos, vel);
}`;

export const COPY_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uTex; varying vec2 vUv;
void main(){ gl_FragColor = texture2D(uTex, vUv); }`;
