// The desks, drawn in the page's ink on cream paper: flat cream tops and fronts, the sides with a few light hatched
// rules, every edge of a visible face inked with a firm line (heavier close up), cylinders inked at their silhouette,
// the in-tray a pastel wooden box in its department's colour with the heap showing over its scooped lip, a pale
// screen on the monitor, pale green leaves on the plant. Far desks fade into the paper.
import { PART_DEFS } from './desk-parts.glsl.js';

export const DESK_FRAG = /* glsl */`
precision highp float;
${PART_DEFS}
uniform sampler2D uPlates;
uniform vec3 uPal[48];
uniform vec3 uPaper, uInk;
uniform float uDpr, uFocal, uEye, uDeskH;
uniform vec2 uFog;
uniform vec4 uTray;
varying vec4 vUV, vMeta, vI;
varying vec3 vN, vW, vL;
varying float vMask;

float h1(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
float bit(float mask, float id){ return mod(floor(mask / exp2(id - 1.0)), 2.0); }
float is(float part, float k){ return step(abs(part - k), 0.1); }
float sdBox(vec2 p, vec2 h){ vec2 d = abs(p) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
// an inked rule dpx pixels away, wpx wide
float rule(float dpx, float wpx){ return 1.0 - smoothstep(wpx * 0.5 - 0.5, wpx * 0.5 + 0.5, dpx); }
// light hatching in screen space: rules across dir, pitch px apart
float hatch(vec2 fc, vec2 dir, float pitch, float cover){
  float d = abs(fract(dot(fc, dir) / pitch) - 0.5) * pitch;
  float w = clamp(cover, 0.0, 1.0) * pitch * 0.5;
  return (1.0 - smoothstep(w - 0.5, w + 0.5, d)) * min(1.0, w * 2.0);
}
vec3 pal(float i){ return uPal[int(mod(i, 35.0) + 0.5)]; }

void main(){
  float part = vMeta.x, id = vMeta.y, tool = vI.x, seed = vI.y, m = vI.z, hot = vI.w;
  vec3 N = normalize(vN);
  float s = uFocal / vW.z;                                   // css px per unit here
  vec2 fc = gl_FragCoord.xy / uDpr;
  vec2 uv = vUV.xy, wh = vUV.zw;
  vec2 fw = max(fwidth(uv), vec2(1e-4));
  bool top = N.y > 0.6, front = !top && N.z < -0.6, side = !top && !front;
  vec3 creamTop = vec3(0.992, 0.984, 0.962), creamFront = vec3(0.973, 0.958, 0.926), creamSide = vec3(0.93, 0.906, 0.86);
  vec3 col = top ? creamTop : front ? creamFront : creamSide;
  float weight = 1.0, edgeAmt = 1.0, extra = 0.0, hatchAmt = side ? 0.12 : 0.0;
  vec2 diag = normalize(vec2(-m * 1.0, 1.7));                  // side rules lean toward the aisle

  if (is(part, SLAB) > 0.5){
    weight = 1.25;
    if (top){
      // where things stand on the top, it darkens a little round them
      float ao = 1.0 - smoothstep(0.0, 7.0, sdBox(vL.xz - uTray.xy, uTray.zw));
      if (bit(vMask, 1.0) > 0.5) ao = max(ao, 1.0 - smoothstep(0.0, 5.0, length(vL.xz - vec2(-62.0, 40.0)) - 7.5));
      if (bit(vMask, 3.0) > 0.5) ao = max(ao, 1.0 - smoothstep(0.0, 4.0, length(vL.xz - vec2(-66.0, 20.0)) - 6.5));
      if (bit(vMask, 5.0) > 0.5) ao = max(ao, 1.0 - smoothstep(0.0, 5.0, length(vL.xz - vec2(80.0, 72.0)) - 6.5));
      col = mix(col, creamSide, 0.45 * ao);
    }
    // a fine rule just under the top's front edge, as the drawing has
    if (front) extra = rule(abs(uv.y - wh.y * 0.32) / fw.y, 0.7) * 0.45;
  } else if (is(part, BODY) + is(part, PANEL) > 0.5){
    if (is(part, PANEL) > 0.5 && front) col = mix(creamFront, creamSide, 0.18);
    // a little shade under the top
    col = mix(col, creamSide, 0.35 * smoothstep(uDeskH - 12.0, uDeskH - 6.0, vW.y) * (front ? 1.0 : 0.0));
  } else if (is(part, FOOT) > 0.5){
    col = mix(uInk, creamSide, 0.12); edgeAmt = 0.0;
  } else if (is(part, DRAWER) > 0.5){
    // a bevel just inside the drawer's edge
    float inset = min(min(uv.x, wh.x - uv.x), min(uv.y, wh.y - uv.y)) - 1.6;
    if (front) extra = rule(abs(inset) / fw.x, 0.7) * 0.4;
  } else if (is(part, PULL) > 0.5){
    col = mix(uInk, creamSide, 0.1); weight = 0.8;
  } else if (is(part, PLATE) > 0.5){
    float u = m < 0.0 ? wh.x - uv.x : uv.x;
    vec2 cell = vec2(mod(tool, 8.0), floor(tool / 8.0));
    col = texture2D(uPlates, vec2((cell.x + u / wh.x) / 8.0, 1.0 - (cell.y + 1.0 - uv.y / wh.y) / 5.0)).rgb;
    edgeAmt = 0.0;
  } else if (is(part, TRAY) > 0.5){
    // a wooden in-tray in the desk's department colour, with a scoop cut from the middle of its front lip
    vec3 c = mix(pal(tool), uPaper, 0.08);
    if (id > 0.5 && id < 1.5 && front){
      vec2 q = vec2((uv.x - wh.x * 0.5) / (wh.x * 0.3), (uv.y - wh.y) / (wh.y * 0.62));
      if (dot(q, q) < 1.0) discard;
    }
    col = top ? (id < 0.5 ? c * 0.86 : mix(c, vec3(1.0), 0.35)) : front ? c : c * 0.9;
    // a faint grain along the boards
    if (!top) extra = hatch(fc, vec2(0.0, 1.0), 3.2, 0.12) * 0.25 * smoothstep(0.5, 1.0, s);
    hatchAmt = 0.0; weight = 1.1;
  } else if (is(part, SHEET) > 0.5){
    float hc = h1(seed * 13.0 + id * 1.7);
    vec3 c = hc < 0.5 ? pal(tool) : pal(floor(hc * 997.0));
    // each caught sheet keeps its colour, so the heap reads as the rain it caught, layer on layer
    col = top ? mix(c, creamTop, 0.28) : mix(c, creamTop, 0.4) * 0.97;
    weight = 0.8; hatchAmt = 0.0;
    if (!top) edgeAmt = 0.45;
    // the top sheet's print: a heading and a few lines, once the sheet is big enough to carry them
    if (top && s > 0.45){
      float lx = uv.x / wh.x, ly = uv.y / wh.y;
      float rows_ = step(0.18, lx) * step(lx, 0.82) * step(0.2, ly) * step(ly, 0.8);
      float l = abs(fract(ly * 5.0) - 0.5) * 2.0;
      float lineV = (1.0 - smoothstep(0.12, 0.35, l)) * rows_ * step(lx, 0.82 - 0.3 * step(0.5, fract(ly * 2.5 + hc)));
      col = mix(col, uInk, lineV * 0.3 * smoothstep(0.45, 0.9, s));
    }
  } else if (is(part, CUP) + is(part, POT) > 0.5){
    float l = smoothstep(-0.6, 0.8, dot(N, normalize(vec3(-0.6, 0.0, -0.8))));
    col = mix(creamSide, creamFront, l);
    if (is(part, POT) > 0.5) col = mix(col, vec3(0.95, 0.86, 0.8), 0.6);
    hatchAmt = 0.0;
  } else if (is(part, INSIDE) > 0.5){
    col = mix(creamSide, uInk, 0.35); hatchAmt = 0.0;
  } else if (is(part, PENCIL) > 0.5){
    float k = vMeta.w;
    vec3 c = k < 0.5 ? vec3(0.99, 0.86, 0.52) : pal(tool + 5.0 + k * 9.0);
    float tipT = uv.y / wh.y;
    col = tipT > 0.93 ? uInk : tipT > 0.84 ? vec3(0.96, 0.89, 0.77) : mix(c, creamTop, 0.15) * (top ? 1.0 : 0.94);
    weight = 0.7; hatchAmt = 0.0; edgeAmt = smoothstep(0.3, 0.7, s);
  } else if (is(part, BOOK) > 0.5){
    vec3 c = pal(tool + 11.0 + vMeta.w * 6.0);
    col = top ? mix(c, creamTop, 0.12) : creamTop;
    if (top){
      float inset = min(min(uv.x, wh.x - uv.x), min(uv.y, wh.y - uv.y)) - 2.2;
      extra = rule(abs(inset) / fw.x, 0.7) * 0.45;
    } else extra = hatch(fc, vec2(0.0, 1.0), 1.8, 0.2) * 0.4;
    hatchAmt = 0.0;
  } else if (is(part, MUG) > 0.5){
    vec3 c = mix(pal(tool), creamTop, 0.35);
    float l = smoothstep(-0.6, 0.8, dot(N, normalize(vec3(-0.6, 0.2, -0.8))));
    col = c * mix(0.88, 1.0, l); hatchAmt = 0.0;
  } else if (is(part, MONITOR) > 0.5){
    // the screen: a pale panel inset in the frame, with a heading bar and a few lines of a list
    if (vMeta.w > 0.5 && front){
      vec2 p = uv / wh;
      float inScreen = step(0.07, p.x) * step(p.x, 0.93) * step(0.1, p.y) * step(p.y, 0.92);
      vec3 scr = vec3(0.9, 0.93, 0.96);
      float bar = step(0.8, p.y) * step(p.y, 0.86) * step(0.12, p.x) * step(p.x, 0.88);
      float l = abs(fract(p.y * 7.0) - 0.5) * 2.0;
      float lines = (1.0 - smoothstep(0.15, 0.4, l)) * step(0.16, p.y) * step(p.y, 0.7) * step(0.14, p.x) * step(p.x, 0.62 - 0.18 * step(0.5, fract(p.y * 3.5)));
      vec3 sc = mix(scr, uInk, max(bar * 0.55, lines * 0.3 * smoothstep(0.35, 0.8, s)));
      col = mix(col, sc, inScreen);
      float ring = min(min(p.x - 0.07, 0.93 - p.x) * wh.x, min(p.y - 0.1, 0.92 - p.y) * wh.y);
      extra = rule(abs(ring) / fw.x, 0.8) * 0.6;
    }
  } else if (is(part, LEAF) > 0.5){
    col = mix(vec3(0.76, 0.87, 0.78), vec3(0.86, 0.93, 0.86), 0.5 + 0.5 * N.z * m);
    weight = 0.7; hatchAmt = 0.0; edgeAmt = smoothstep(0.3, 0.7, s);   // far off a leaf is a touch of green, not a tick of ink
    extra = rule(abs(uv.x - wh.x * 0.5) / fw.x, 0.6) * 0.35 * edgeAmt;   // the leaf's midrib
  }

  // the sides' light rules; a face too narrow on screen to carry them takes a faint even tone instead
  if (hatchAmt > 0.0){
    vec2 fpx = wh / fw;
    float hh = mix(hatchAmt * 0.4, hatch(fc, diag, 5.0, hatchAmt), smoothstep(6.0, 12.0, min(fpx.x, fpx.y)));
    col = mix(col, uInk, hh * 0.6);
  }

  // every visible edge of a face is inked: firm close up, thinning and fading far off
  float e = vMeta.z, dpx = 1e4;
  if (mod(e, 2.0) > 0.5) dpx = min(dpx, uv.x / fw.x);
  if (mod(floor(e / 2.0), 2.0) > 0.5) dpx = min(dpx, (wh.x - uv.x) / fw.x);
  if (mod(floor(e / 4.0), 2.0) > 0.5) dpx = min(dpx, uv.y / fw.y);
  if (mod(floor(e / 8.0), 2.0) > 0.5) dpx = min(dpx, (wh.y - uv.y) / fw.y);
  float wpx = weight * mix(0.7, 1.75, smoothstep(0.2, 1.1, s)) * (1.0 + 0.4 * hot);
  float ink = rule(dpx, wpx) * smoothstep(0.03, 0.1, s);
  // cylinders: inked where they turn away
  if (is(part, CUP) + is(part, MUG) + is(part, POT) > 0.5){
    vec3 V = normalize(vec3(0.0, uEye, 0.0) - vW);
    ink = max(ink, smoothstep(0.8, 0.93, 1.0 - abs(dot(N, V))));
  }
  vec3 inkCol = mix(uInk, vec3(0.2, 0.42, 0.8), hot);
  col = mix(col, inkCol, max(ink * edgeAmt, extra));
  // the desk that caught the slip being named: a light blue wash
  col = mix(col, vec3(0.86, 0.91, 1.0), hot * 0.25);
  // distance: the far field fades into the paper on its way to the vanishing point
  float f = smoothstep(uFog.x, uFog.y, vW.z);
  f = f * (2.0 - f);
  gl_FragColor = vec4(mix(col, uPaper, f), 1.0);
}`;
