// Sampling the tool marks' atlases (marks.js) in the desk shader: the true colours (how much of them shows is
// colour-glsl.js), the same texel as engraving ink for the sheet's printed mark, and the white outlined cut-out each
// mark is at rest.
import { OUTLINE_RANGE } from './mark-outline.js';

export const markGlsl = /* glsl */ `
uniform sampler2D uMarks;
uniform sampler2D uOutline; // mark-outline.js: cut-out coverage; distances to an inner stroke, an edge, a drawn line
const float OUTLINE_RANGE = ${OUTLINE_RANGE.toFixed(1)};
const float MARK_WEIGHT = 1.7;   // a mark's rules against the scene's line (wpx): the weight of a confident ink line

vec2 markUV(float idx, vec2 p){
  vec2 cell = vec2(mod(idx, MGRID.x), floor(idx / MGRID.x));
  vec2 k = MBOX / MGRID;
  return vec2((cell.x + 0.5) / MGRID.x + p.x * k.x, 1.0 - (cell.y + 0.5) / MGRID.y + p.y * k.y);
}
// one seed tool's mark from the atlas at p in [-1, 1]^2 (y up): premultiplied colour and coverage, with explicit
// gradients so it can be sampled under any branch; mipmaps keep small marks from sparkling
vec4 markTex(float idx, vec2 p, vec2 gx, vec2 gy){
  if (max(abs(p.x), abs(p.y)) > 1.0) return vec4(0.0);
  vec2 k = MBOX / MGRID;
  return textureGrad(uMarks, markUV(idx, p), gx * k, gy * k);
}
// the same texel as engraving ink: dark and saturated parts print, light parts stay paper
float markDensity(vec4 m){
  vec3 rgb = m.rgb / max(m.a, 1e-3);
  float lum = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
  return m.a * min(1.0, pow(1.0 - lum, 0.6) * 1.15);
}
float markInk(float idx, vec2 p, vec2 gx, vec2 gy){ return markDensity(markTex(idx, p, gx, gy)); }

// The mark at rest, a paper cut-out drawn in outline: x its coverage (the cut is where it is over half), y the ink of
// its edge, its drawn lines and its inner strokes, all one rule MARK_WEIGHT x wpx device px wide at any size, z the mark's
// size on screen (px). Sizes are judged in line widths, so DPR 1 and DPR 2 drop the inner strokes at the same CSS size.
vec3 markOutline(float idx, vec2 p, vec2 gx, vec2 gy, float wpx){
  if (max(abs(p.x), abs(p.y)) > 1.0) return vec3(0.0);
  vec2 k = MBOX / MGRID;
  vec2 uv = markUV(idx, p), tex = MGRID * 128.0;
  float tpp = max(max(length(gx * k * tex), length(gy * k * tex)), 1e-4);   // atlas texels per device px
  float size = 2.0 * MBOX * 128.0 / tpp;
  // coverage and the three distances (texels). Magnified, the four texels round p are decoded before they are
  // blended: blending the stored square roots would bulge every rule wider than it is between texels
  vec4 o;
  if (tpp < 1.0){
    vec2 st = uv * tex - 0.5, i0 = floor(st), f = st - i0;
    vec4 a = textureLod(uOutline, (i0 + vec2(0.5, 0.5)) / tex, 0.0), b = textureLod(uOutline, (i0 + vec2(1.5, 0.5)) / tex, 0.0);
    vec4 c = textureLod(uOutline, (i0 + vec2(0.5, 1.5)) / tex, 0.0), e = textureLod(uOutline, (i0 + vec2(1.5, 1.5)) / tex, 0.0);
    a.gba *= a.gba; b.gba *= b.gba; c.gba *= c.gba; e.gba *= e.gba;
    o = mix(mix(a, b, f.x), mix(c, e, f.x), f.y);
  } else {
    o = textureGrad(uOutline, uv, gx * k, gy * k);
    o.gba *= o.gba;
  }
  vec3 d = o.gba * OUTLINE_RANGE / tpp;   // px to: an inner stroke, the cut-out's edge, a drawn line
  // one rule for the edge, the drawn lines and the inner strokes: MARK_WEIGHT times the scene's line. A small mark
  // keeps its rules in proportion, so it stays a white shape rather than a blot of ink
  float rw = min(MARK_WEIGHT * wpx, 0.07 * size);
  float rim = 1.0 - smoothstep(rw - 0.5, rw + 0.5, d.y);
  float line = 1.0 - smoothstep(0.5 * rw - 0.5, 0.5 * rw + 0.5, d.z);
  float inner = (1.0 - smoothstep(0.5 * rw - 0.5, 0.5 * rw + 0.5, d.x)) * smoothstep(10.0 * wpx, 16.0 * wpx, size);
  // once a mark is too small for its lines to be told apart (a jar's picture, a lantern's tassels, a face drawn in
  // lines), its ink eases off, so it reads as a pale shape like its neighbours rather than a dark dot
  float ease = mix(0.4, 1.0, smoothstep(8.0 * wpx, 13.0 * wpx, size));
  // a drawn line's white ends at its centre where it faces out (mark-outline.js), so the cut takes in the line's own
  // rule: the line is the mark's edge there, whole and unbroken
  return vec3(max(o.r, line), max(max(rim, line), inner) * ease, size);
}
`;
