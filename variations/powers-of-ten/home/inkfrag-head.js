// The desk world's fragment shader, its head: uniforms, varyings, the contour field and mark printing it draws on,
// and the per-face tone helpers (inkfrag.js composes the shader).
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
uniform float uAir;        // aerial perspective's reach, x the near range (grows as the camera pulls back, so the hall keeps its ink)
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
const float FAR_TONE = 0.6;   // how much of the drum's tone holds at the far end of the hall (inkfrag.js)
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

// your desk, drawn as an object rather than a block: a writing pad framed by a double rule under the sheet, a mug's
// ring, and a lit lip along the top's front edge, cut into the dark front as a paper rule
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
    // an old mug ring by the sheet, on the pad's near left: the wear that makes it your desk (the giant desk has it too)
    float mr = length(vLocal.xz - vec2(-0.48, 0.40)) - 0.058;
    ink = max(ink, 0.75 * max(ruleAt(mr, 1.1 * px), ruleAt(mr + 0.0093, 0.8 * px)));
    // the pad's back rules run under the trays: with the trays up they would show in the gaps between them
    ink *= 1.0 - smoothstep(0.0, 0.15, uTrays) * step(vLocal.z, -0.17);
  } else if (N.z > 0.5){
    if (vLocal.z > 0.6) clear = ruleAt(vLocal.y - 0.762, 1.2 * px);   // the lit lip of the top
  }
}

`;
