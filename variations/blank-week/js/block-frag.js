// The block's face in ink: a pastel, a navy outline of constant pixel weight, hatching on the lower edge, and the
// kind's mark and word on the top. Output follows the world's convention: colour premultiplied, alpha = coverage.
import { clearGlsl } from './clear-glsl.js';
export const blockFrag = /* glsl */ `
${clearGlsl}
in vec2 vFace;
flat in vec2 vFaceSize;
flat in vec3 vDims;
flat in float vFlat;
flat in float vKindF;
flat in float vTone;
in float vDist;
in vec3 vN;
uniform vec3 uFill[8];
uniform float uAspect[8];
uniform sampler2D tLabels;
uniform float uRows;
uniform float uCell;     // atlas cell aspect (width / height)
uniform vec3 uInk;
uniform vec2 uFade;
uniform float uLine;     // outline weight, device px
void main(){
  int k = int(vKindF + 0.5);
  vec3 fill = uFill[k];
  fill = mix(fill, fill * 0.94 + 0.04, vTone);
  vec2 fw = max(fwidth(vFace), vec2(1e-5));
  float edge = min(min(vFace.x / fw.x, (vFaceSize.x - vFace.x) / fw.x), min(vFace.y / fw.y, (vFaceSize.y - vFace.y) / fw.y));
  float facePx = min(vFaceSize.x / fw.x, vFaceSize.y / fw.y);
  float lw = clamp(0.16 * facePx, 0.3, uLine);
  float line = 1.0 - smoothstep(lw - 0.5, lw + 0.4, edge);
  line *= smoothstep(1.5, 5.0, facePx) * 0.5 + 0.5;
  vec3 col;
  if (vFlat > 0.5){
    col = fill;
    // hatching along the near edge, as an engraver shades the turned-away side; fades out where it would shimmer
    float band = smoothstep(0.55, 0.0, vFaceSize.y - vFace.y);
    float hf = max(fw.x, fw.y) * 9.0;
    float hatch = step(0.62, fract((vFace.x + vFace.y) * 4.5)) * band * (1.0 - smoothstep(0.3, 0.7, hf));
    col = mix(col, fill * 0.78, hatch * 0.55);
    // the word and the real mark of the tool, top left, upright for someone looking down the week
    float pad = 0.14;
    float th = min(0.66, 0.46 * vFaceSize.y);
    float asp = uAspect[k];
    float wmax = vFaceSize.x - 2.0 * pad;
    th = min(th, wmax / asp);
    if (th > 0.2){
      vec2 t = vec2(vFace.x - pad, vFace.y - pad) / th;
      if (t.x > 0.0 && t.y > 0.0 && t.y < 1.0 && t.x < asp){
        vec2 uv = vec2(t.x / uCell, 1.0 - (float(k) + t.y) / uRows);
        vec4 tx = texture(tLabels, uv);
        col = mix(col, tx.rgb, tx.a);
      }
    }
  } else {
    float side = 0.72 + 0.1 * vN.x;
    col = fill * side;
    float hf = fw.y * 7.0;
    col = mix(col, fill * 0.55, step(0.5, fract(vFace.x * 6.0)) * 0.3 * (1.0 - smoothstep(0.3, 0.7, hf)));
  }
  col = mix(col, uInk, line * 0.92);
  float a = (1.0 - smoothstep(uFade.x, uFade.y, vDist)) * (1.0 - rectClear(gl_FragCoord.xy));
  pc_fragColor = vec4(col * a, a);
}
`;
