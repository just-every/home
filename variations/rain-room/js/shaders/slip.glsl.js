// A slip is a sheet of paper: a strip of segments bowed along its length, laid along its direction of travel, rolling
// and fluttering as it falls. The lit face is its pastel colour, printed as the document it is (slip-print.glsl.js),
// some with a dog-eared corner; the turned underside is paler, the print showing faintly through. The nearest, largest
// sheets are drawn from the inked sprite sheet instead (art/slips.svg: sixteen paper forms), tinted to their colour.
// Opaque and
// depth-tested so tens of thousands need no sorting: near rows sit in front of far ones. Built with SHADOW defined,
// the same vertex shader lays a soft shadow under each large near sheet.
export const SIP_SEGMENTS = 6;

import { CIRCLES } from '../config.js';
import { SLIP_PRINT } from './slip-print.glsl.js';

export const SLIP_VERT = /* glsl */`
precision highp float;
attribute vec2 aCorner;            // x: across -1..1, y: along -1..1
attribute vec2 aRef;
attribute vec4 aA;                 // half length, half width, colour (+64: a stronger tone), row (0 far .. 1 near)
attribute float aZ;                // depth-buffer value: just behind its tray's front wall
attribute float aHot;              // 1 while this slip is the one being named
uniform sampler2D uState, uP0, uP1;
uniform vec2 uRes;
uniform float uTime, uDensity, uSizeScale;
uniform vec3 uPal[48], uStr[48];
uniform float uDoc[48];
uniform vec3 uPaper, uInk;
uniform vec4 uC[${CIRCLES}];       // the dry ellipses: centre, horizontal semi-axis
uniform float uK[${CIRCLES}];      // vertical semi-axis over horizontal
uniform vec4 uLeak;                // x of up to three gaps in the roof and their half width
uniform float uSpriteMin;          // sheets at least this long (half length, px) are drawn from the sprite sheet
float bump(float x, float c, float w){ return 1.0 - smoothstep(0.55, 1.0, abs(x - c) / w); }
varying vec2 vUv;
varying vec3 vCol, vAcc;
varying vec2 vHalf;
varying float vFace, vFade, vHot, vShade, vDoc, vSeed, vSprite;

void main(){
  vec4 s = texture2D(uState, aRef), a = texture2D(uP0, aRef), b = texture2D(uP1, aRef);
  if (b.z > uDensity) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 pos = s.xy, vel = s.zw;
  float rs = b.y;
  float rem = pos.y - a.y;
  float land = 1.0 - smoothstep(0.0, 18.0 * rs + 4.0, rem);
  // the edge of a dry ellipse is soft: sheets shrink and pale as they come to it, so no line of specks rides the rim
  float rim = 1.0;
  for (int k = 0; k < ${CIRCLES}; k++){
    float A = uC[k].z;
    if (A < 1.0) continue;
    float e = length(vec2((pos.x - uC[k].x) / A, (pos.y - uC[k].y) / max(A * uK[k], 1.0)));
    // the roof's gaps are open to the rain: no softening there
    float open_ = k == ${CIRCLES - 1} ? uC[k].w * max(bump(pos.x, uLeak.x, uLeak.w), max(bump(pos.x, uLeak.y, uLeak.w), bump(pos.x, uLeak.z, uLeak.w))) : 0.0;
    rim = min(rim, mix(smoothstep(1.0, 1.22, e), 1.0, max(open_, aHot)));
  }
  land *= mix(0.0, 1.0, rim);
  // a slow roll about its long axis: face-on, edge-on, and over
  float roll = uTime * (0.5 + 0.7 * fract(a.w * 13.7)) + a.w * 6.283;
  float turn = cos(roll);
  float wide = mix(mix(0.34, 1.0, abs(turn)), 1.0, aHot);
  // a sprite sheet form keeps its own proportions (its cell is 96 x 128)
  float sprite = aA.x * uSizeScale >= uSpriteMin ? floor(fract(a.w * 31.7) * 16.0) : -1.0;
  vec2 own = vec2(sprite >= 0.0 ? aA.x * 0.75 : aA.y, aA.x);
  vec2 half_ = mix(vec2(own.x * wide, own.y) * land * uSizeScale, vec2(15.0, 23.0) * uSizeScale * land, aHot);
  // aligned to its travel, swinging a little from side to side as a falling sheet does (more close up, calm far off)
  float flutter = (0.07 + 0.2 * aA.w) * sin(uTime * (1.1 + 0.9 * fract(a.w * 5.1)) + a.w * 12.0);
  float ang = mix(atan(vel.x, vel.y + 1e-3) + 0.1 * sin(roll * 0.6 + 1.3) + flutter, 0.14, aHot);
  vec2 axis = vec2(sin(ang), cos(ang)), perp = vec2(cos(ang), -sin(ang));
  // the curl: a bow along the length plus a slight S
  float t = aCorner.y, curl = mix(0.34 * sin(roll * 0.7 + a.w * 9.0) + 0.16, 0.18, aHot);
  float bow = curl * (1.0 - t * t) * half_.x * 1.25 + 0.12 * sin(roll + a.w * 5.0) * (t * t * t - t) * half_.x;
  // and a twist, so its corners lift unevenly
  float twist = 0.16 * sin(roll * 0.9 + a.w * 3.0) * (1.0 - aHot);
  vec2 world = pos + perp * (aCorner.x * half_.x + bow + twist * aCorner.x * t * half_.x) + axis * (t * half_.y);
  float z = mix(aZ, -0.999, aHot);
#ifdef SHADOW
  // only the large sheets cast one: offset down and to the right, a little larger and soft
  if (half_.y < 10.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float lift = half_.y / 24.0;
  world += vec2(2.0, 4.5) * lift * (1.0 + 1.5 * aHot) + perp * aCorner.x * 2.0 + axis * t * 2.0;
  half_ += 2.0;
  z = min(z + 0.002, 0.9999);
#endif
  gl_Position = vec4(world.x / uRes.x * 2.0 - 1.0, 1.0 - world.y / uRes.y * 2.0, z, 1.0);
  vHot = aHot;
  vUv = aCorner;
  vHalf = half_;
  vFace = turn;
  // light across the curl: the bowed middle catches it, the edges fall away
  vShade = 0.5 + 0.5 * cos(roll * 0.5 + aCorner.x * 1.1 + t * curl * 2.0);
  vFade = (pow(1.0 - aA.w, 1.1) * 0.5 + (1.0 - rim) * 0.5) * (1.0 - aHot);
  int idx = int(aA.z + 0.5), base = idx >= 64 ? idx - 64 : idx;
  vCol = idx >= 64 ? uStr[base] : uPal[base];
  vAcc = mix(uStr[base], uInk, 0.12);
  vDoc = uDoc[base];
  vSeed = fract(a.w * 31.7);
  vSprite = sprite;
}`;

export const SLIP_FRAG = /* glsl */`
precision highp float;
uniform vec3 uPaper, uInk;
uniform sampler2D uSprites;
varying vec2 vUv;
varying vec3 vCol, vAcc;
varying vec2 vHalf;
varying float vFace, vFade, vHot, vShade, vDoc, vSeed, vSprite;
${SLIP_PRINT}

void main(){
  vec2 e = (1.0 - abs(vUv)) * vHalf;          // pixels to the edge, across and along
  float W = 2.0 * vHalf.x, L = 2.0 * vHalf.y;
  float u = (vUv.x + 1.0) * 0.5, v = (vUv.y + 1.0) * 0.5;
  bool face = vFace > 0.0;
  if (vSprite >= 0.0){
    // a form from the sprite sheet: its own outline and print, its paper tinted toward this slip's colour; turned
    // over, the paler back with the print mirrored through
    vec2 cell = vec2(mod(vSprite, 4.0), floor(vSprite / 4.0));
    vec4 t = texture2D(uSprites, vec2((cell.x + (face ? u : 1.0 - u)) / 4.0, 1.0 - (cell.y + v) / 4.0));
    if (t.a < 0.5) discard;
    vec3 c = t.rgb / max(t.a, 1e-3);
    vec3 paper = mix(vCol, uPaper, 0.3);
    // the sheet's own deep navy is drawn in the page's ink, and lighter, so a form reads as print, not a dark block
    float inkness = 1.0 - smoothstep(0.25, 0.7, dot(c, vec3(0.3, 0.5, 0.2)));
    c = mix(c, mix(uInk, uPaper, 0.22), inkness);
    vec3 tinted = c * mix(vec3(1.0), paper / vec3(0.973, 0.957, 0.922), 0.55);
    vec3 col = mix(tinted, vec3(1.0, 0.99, 0.96), 0.2 * vShade) * mix(0.95, 1.0, vShade);
    if (!face) col = mix(mix(paper, vec3(0.97, 0.98, 1.0), 0.5), col, 0.12);
    gl_FragColor = vec4(mix(col, uPaper, vFade), 1.0);
    return;
  }
  // a dog-eared corner on some of the larger sheets: the corner folded back over the face
  float fold = 0.0, crease = 0.0;
  if (vSeed < 0.38 && L > 20.0){
    float f = 0.26 * min(W * 1.6, L), a = (1.0 - u) * W, b = v * L;
    if (a + b < f) discard;
    fold = step(f, a + b) * step(a, f) * step(b, f);
    crease = 1.0 - smoothstep(0.3, 1.1, abs(a + b - f) * 0.7071);
  }
  float d = min(e.x, e.y);
  float soft = 0.16 + 0.36 * smoothstep(2.5, 11.0, min(vHalf.x, vHalf.y));
  float line = (1.0 - smoothstep(0.3, 1.25, d)) * mix(soft, 0.92, vHot);
  vec3 top = mix(vCol, uPaper, 0.38);
  vec3 lit = mix(top, vec3(1.0, 0.99, 0.96), 0.28 * vShade);
  vec3 shade = mix(top, uInk, 0.09 * (1.0 - vShade));
  vec3 fill = mix(shade, lit, vShade);
  vec3 under = mix(fill, vec3(0.97, 0.98, 1.0), 0.55);
  // the print, on the face; on the underside only a ghost of it, mirrored, showing through
  vec2 pr = vec2(0.0);
  if (vHalf.y > 7.0 && vHalf.x > 2.6){
    pr = slipPrint(vDoc, face ? u : 1.0 - u, v, W, L, vSeed);
    pr.x *= smoothstep(2.6, 5.0, vHalf.x);
  }
  vec3 col = face ? mix(fill, mix(vAcc, uPaper, 0.25), pr.y * 0.85) : under;
  col = mix(col, uInk, face ? pr.x * 0.42 : pr.x * 0.06);
  // the folded flap shows the paler back, darkening into the crease
  vec3 flap = face ? under : fill;
  col = mix(col, flap * mix(0.9, 1.0, smoothstep(0.0, 6.0, abs((1.0 - u) * W + v * L))), fold);
  col = mix(col, uInk, clamp(line * 0.78 + crease * 0.55 * step(20.0, L), 0.0, 1.0));
  col = mix(col, uPaper, vFade);
  gl_FragColor = vec4(col, 1.0);
}`;

// the soft shadow a large sheet throws on whatever is behind it
export const SLIP_SHADOW_FRAG = /* glsl */`
precision highp float;
uniform vec3 uInk;
varying vec2 vUv;
varying vec2 vHalf;
varying float vFade, vHot;
void main(){
  vec2 e = (1.0 - abs(vUv)) * vHalf;
  float a = smoothstep(0.0, 4.0, min(e.x, e.y)) * mix(0.1, 0.16, vHot) * (1.0 - vFade);
  gl_FragColor = vec4(uInk * 0.6, a);
}`;
