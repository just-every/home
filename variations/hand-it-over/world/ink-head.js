// The fragment shader's declarations and helpers: the varyings and uniforms it reads, the engraving's face
// tones, your desk's own rules and the drum floor. The shader's body is inkfrag.js.
import { common } from './glsl-common.js';
import { contours } from './contours.js';
import { markGlsl } from './mark-glsl.js';
import { RUN } from './colour-glsl.js';

export const inkHead = /* glsl */ `
${common}
uniform vec3 uPaper;
uniform vec3 uSheetPaper;
uniform vec3 uInk;
uniform vec3 uInkDeep;
uniform vec3 uVerm;
uniform vec3 uLight;
uniform float uPitch;       // device px between lines
uniform float uFadeDist;
uniform vec4 uClearRect;    // device px, y from bottom: x0,y0,x1,y1
uniform float uClearAmt;
uniform float uClearLift;  // how far the clearing lifts tone (the close beat clears harder, over desks)
uniform float uNavBand;     // device px from the top kept near-bare
uniform float uVermOn;
uniform float uVermInk;     // the waiting sheet: how far its tab, mark and lines have printed (0..1)
uniform float uTrays;       // how far the policy trays have risen out of your desk
uniform float uYourCut;     // your lane's sheets past this axial z are not drawn (desk.js)
uniform float uLaneSheet;   // 1 on lane sheets
uniform float uCone;        // how much the vault above the vanishing point is left as bare paper
in vec2 vLogoFlash;
in vec3 vNormalL;
in vec3 vLocal;
in vec3 vWorld;
in float vPool;
in vec2 vUv;
in float vWall;
in float vPxM;
in vec2 vDrum;
flat in int vKind;
flat in float vCol;
flat in float vShelf;
flat in float vMark;
flat in vec3 vMarkW;
flat in vec2 vMarkS;
flat in vec3 vScale;
flat in float vFlip;
uniform float uRailPx;      // device px of a ledger rule
#ifdef RAIL
in float vAcross;
#endif
${contours}
${markGlsl}
#define MARK_RULE (0.42 * uPitch)   // a mark's rules: the weight of the scene's own lines (about 1.5 px at DPR 1)
const vec3 PENCIL = vec3(0.37, 0.39, 0.43);   // the unlit world's graphite: a clear mid-grey line
const vec3 HOT = vec3(1.0, 0.985, 0.93);     // the white-hot front at everything
const float DESK_WASH = ${RUN.wash.toFixed(2)};   // how far a lit desk's paper takes its mark's pastel (colour-glsl.js)

// a soft ellipse round the copy's box (it covers the box's corners), feathered over 'feather' px
float clearMask(vec2 p, vec4 r, float feather){
  vec2 c = 0.5 * (r.xy + r.zw);
  vec2 hs = 0.5 * (r.zw - r.xy) * 1.22 + 12.0;
  float e = length((p - c) / hs);
  return 1.0 - smoothstep(1.0, 1.0 + feather / min(hs.x, hs.y), e);
}

// per-face engraving tone for desks and lamps (local desk frame: y up, z toward the aisle you look down)
// bright tops, near-solid fronts, dark sides and lamps with bright caps
// a banknote plate: bright paper tops with a few fine lines, dark indigo fronts, mid sides.
// Your desk is drawn heavier: a ruled mid-tone top the waiting sheet stands out on, and a near-solid front.
float faceTone(vec3 N, float lam, bool own){
  if (vKind == 3) return N.y > 0.5 ? 0.95 : (own ? 0.2 : 0.3) + 0.12 * lam;
  if (vShelf > 0.5){
    // a wall shelf (local up points into the drum): a light front with a few rules, a mid side,
    // and a darker underside the lamp hangs from
    if (N.y > 0.5) return 0.3;
    if (N.y < -0.5) return 0.6;
    return abs(N.z) >= abs(N.x) ? 0.62 : 0.42;
  }
  if (N.y > 0.5) return own ? 0.66 : 0.62;
  if (N.y < -0.5) return 0.05;                                  // the deep shadow under the overhanging top
  bool front = abs(N.z) >= abs(N.x);
  // the recessed body sits in the shadow of the top slab: darkest just under it
  bool body = max(abs(vLocal.x) / 0.74, abs(vLocal.z) / 0.46) < 1.01 && vLocal.y < 0.641;
  float t = front ? (own ? (body ? 0.0 : 0.06) : 0.15) : (own ? 0.2 : 0.3);
  t += 0.1 * lam;                                              // the lit side of each pair reads a step lighter
  if (body) t -= 0.12 + 0.18 * smoothstep(0.5, 0.63, vLocal.y);
  return t - 0.04 * (1.0 - clamp(vLocal.y / 0.78, 0.0, 1.0)); // darker toward the floor
}

// your desk, drawn as an object rather than a block: a writing pad framed by a double rule under the sheet,
// and a lit lip along the top's front edge, cut into the dark front as a paper rule
float ruleAt(float e, float wpx){
  float d = abs(e) / max(fwidth(e), 1e-6);
  return 1.0 - smoothstep(0.5 * wpx - 0.5, 0.5 * wpx + 0.6, d);
}
float boxSd(vec2 p, vec2 c, vec2 hs){ vec2 q = abs(p - c) - hs; return max(q.x, q.y); }
void ownDetail(vec3 N, inout float t, out float ink, out float clear){
  float px = uRailPx / 1.25;
  ink = 0.0; clear = 0.0;
  if (vKind != 0) return;
  if (N.y > 0.5){
    float e = boxSd(vLocal.xz, vec2(-0.19, 0.15), vec2(0.37, 0.41));
    if (e < 0.0) t -= 0.12;                                      // the pad is a step darker than the top
    ink = max(ruleAt(e, 1.3 * px), ruleAt(e + 0.024, 0.9 * px));
    // the pad's back rules run under the trays: with the trays up they would show in the gaps between them
    ink *= 1.0 - smoothstep(0.0, 0.15, uTrays) * step(vLocal.z, -0.17);
  } else if (N.z > 0.5){
    if (vLocal.z > 0.6) clear = ruleAt(vLocal.y - 0.762, 1.2 * px);   // the lit lip of the top
  }
}

// drum surface: desk shadows and a tile grid on the floor; sets the district column and the floor rules
float drumTone(out float dcol, out float rule){
  float z = vLocal.z;
  float s = vLocal.x - twistAt(z);
  float col = floor(s / uSpS + 0.5);
  float x = s - col * uSpS;
  float row = floor((uZ0 - z) / uSpZ + 0.5);
  float dzr = z - (uZ0 - row * uSpZ);
  float inRow = step(-0.5, row) * step(row, uRows);
  vec2 foot = (abs(col) < 0.5 && row < 0.5) ? vec2(uOwn) : DESK_FOOT;
  vec2 q = abs(vec2(x, dzr)) - vec2(0.97, 0.66) * foot;
  float under = (1.0 - smoothstep(-0.05, 0.25, max(q.x, q.y))) * inRow * (1.0 - shelfCol(phiOf(colS(col)))) * (1.0 - bandCol(phiOf(colS(col))));
  float t = 0.7 - 0.34 * under;
  dcol = s / uSpS;
  // floor tiles: rules along the axis (rays to the vanishing point) and across at every half row,
  // each faded out by its own on-screen spacing so the far floor settles to an even light tone
  vec2 tile = vec2(s / (0.5 * uSpS), (z - uZ0 - 0.5 * uSpZ) / (0.5 * uSpZ));
  vec2 tw = max(fwidth(tile), vec2(1e-5));
  vec2 tdp = abs(fract(tile + 0.5) - 0.5) / tw;                 // px to the nearest rule
  vec2 tvis = 1.0 - smoothstep(vec2(1.0 / 14.0), vec2(1.0 / 5.0), tw);
  vec2 tcov = (1.0 - smoothstep(vec2(0.2), vec2(1.1), tdp)) * tvis;
  // the tile rules stay on the floor; the walls and the vault are a clean plate
  float flat0 = 1.0 - step(0.02, abs(phiOf(s)));
  rule = max(tcov.x, tcov.y) * 0.5 * flat0 * (1.0 - under);
  // the ruled lines between districts, drawn in as the camera rises
  float bd = abs(mod(s / uSpS, DCOLS) - 0.5 * DCOLS) * uSpS / max(fwidth(s), 1e-5);
  rule = max(rule, (1.0 - smoothstep(uRailPx * 0.8 - 0.5, uRailPx * 0.8 + 0.7, bd)) * smoothstep(0.3, 0.8, uTint));
  return t;
}

`;
