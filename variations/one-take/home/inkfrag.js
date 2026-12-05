// The desk world's fragment shader: one continuous world contour field (contours.js) over the floor, the drum and
// the desks, the paper's own printed rules, and the tool marks as white outlined cut-outs (mark-glsl.js).
// INK_LINES (ink-lines.js) is re-exported here for the page figures (kit/gl/ink.js imports it from this module).
import { common } from './glsl-common.js';
import { contours } from './contours.js';
import { markGlsl } from './mark-glsl.js';
import { RUN } from './colour-glsl.js';
import { PROPS } from './props.js';
const f3 = (x) => x.toFixed(3);
export { INK_LINES } from './ink-lines.js';

export const inkFrag = /* glsl */ `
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
uniform vec2 uVault;        // above the vanishing point the far drawing thins to paper: how much, from how near (m). Strongest
                            // and nearest on a phone, where that fills the frame and the walls' tiers crowd its top corners
uniform float uRowsBehind;  // rows of desks behind yours (the flight starts among them)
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
const float DESK_WASH = ${RUN.wash.toFixed(2)};   // how far a lit desk's paper takes its mark's pastel (colour-glsl.js)

// a soft ellipse round the copy's box (it covers the box's corners), feathered over 'feather' px
float clearMask(vec2 p, vec4 r, float feather){
  vec2 c = 0.5 * (r.xy + r.zw);
  vec2 hs = 0.5 * (r.zw - r.xy) * 1.22 + 12.0;
  hs.y = max(hs.y, 0.24 * hs.x);   // a one-line headline still gets a full-height clearing round it
  float e = length((p - c) / hs);
  return 1.0 - smoothstep(1.0, 1.0 + feather / min(hs.x, hs.y), e);
}

// per-face engraving tone for desks and lamps (local desk frame: y up, z toward the aisle you look down)
// bright tops, near-solid fronts, dark sides and lamps with bright caps
// a banknote plate: bright paper tops with a few fine lines, dark indigo fronts, mid sides.
// Your desk is drawn heavier: a ruled mid-tone top the waiting sheet stands out on, and a near-solid front.
const vec3 SCREEN = vec3(${f3(PROPS.screen.x)}, ${f3(PROPS.screen.y0)}, ${f3(PROPS.screen.h)});   // x, bottom, height above the top
const float SCREEN_HW = ${f3(PROPS.screen.hw)};
// what stands on the top: a tray of papers (a mid rim round a bright sheet), and a screen whose face is a lit
// display in a dark bezel, its back, edges and foot dark
float propTone(vec3 N, float lam){
  vec3 l = vLocal - vec3(0.0, uDeskTop, 0.0);
  if (l.z > 0.0){
    if (N.y > 0.5) return l.y > 0.045 ? 0.97 : 0.46;
    return 0.3 + 0.1 * lam;
  }
  if (N.z > 0.5 && l.y > SCREEN.y + 0.005){
    vec2 d = abs(vec2(l.x - SCREEN.x, l.y - SCREEN.y - 0.5 * SCREEN.z)) - vec2(SCREEN_HW - 0.024, 0.5 * SCREEN.z - 0.022);
    return max(d.x, d.y) < 0.0 ? 0.96 : 0.1;
  }
  if (N.y > 0.5) return 0.34;
  return 0.14 + 0.08 * lam;
}
// a wall shelf near the eye is drawn as the floor desks are; far off it stays one cheap block (0..1)
float shelfNear(){ return smoothstep(10.0, 22.0, vPxM); }
// how far down a shelf's cabinet a point is: 0 under its top board to 1 at its underside (world.js: local y -0.5..-0.1)
float shelfF(){ return clamp((vLocal.y + 0.5) / 0.4, 0.0, 1.0); }
float faceTone(vec3 N, float lam, bool own){
  if (vKind == 3) return N.y > 0.5 ? 0.95 : (own ? 0.2 : 0.3) + 0.12 * lam;
  if (vShelf > 0.5){
    // a wall shelf: its local up points into the drum, so its local top is the underside a visitor looks up at (its
    // mark hangs there) and its SHELF_LO end is its top, against the wall. Far off: one engraved block, a light front,
    // a mid side, a darker underside. Near, drawn as the floor desks are: a thin bright top board (the slab, deskVert)
    // over an inset cabinet whose fronts sit in its shadow, darker toward a dark underside; shelfInk rules its panels.
    bool cab = vLocal.y < -0.05;
    float far = N.y > 0.5 ? 0.3 : N.y < -0.5 ? 0.6 : abs(N.z) >= abs(N.x) ? 0.62 : 0.42;
    float near;
    if (!cab) near = N.y > 0.5 ? 0.08 : N.y < -0.5 ? 0.6 : 0.5 + 0.08 * lam;      // the board: its edges a step lighter than the cabinet, its lip in shadow
    else if (N.y > 0.5) near = 0.16;
    else near = (abs(N.z) >= abs(N.x) ? 0.24 : 0.36) + 0.1 * lam - 0.1 * smoothstep(0.4, 1.0, shelfF());
    return mix(far, near, shelfNear());
  }
  if (vLocal.y > uDeskTop + 0.002) return propTone(N, lam);
  if (N.y > 0.5) return own ? 0.66 : 0.62;
  if (N.y < -0.5) return 0.05;                                  // the deep shadow under the overhanging top
  bool front = abs(N.z) >= abs(N.x);
  // the parts under the top sit in the shadow of the top slab: darkest just under it
  bool body = max(abs(vLocal.x) / 0.74, abs(vLocal.z) / 0.46) < 1.01 && vLocal.y < 0.641;
  float t = front ? (own ? (body ? 0.0 : 0.06) : 0.15) : (own ? 0.2 : 0.3);
  t += 0.1 * lam;                                              // the lit side of each pair reads a step lighter
  if (body) t -= 0.12 + 0.18 * smoothstep(0.5, 0.63, vLocal.y);
  // inside the knee hole (the modesty panel's face and the inner sides of pedestal and leg) the light hardly reaches
  bool knee = body && vLocal.x > -0.27 && vLocal.x < 0.67 && (vLocal.z < -0.36 || abs(N.x) > 0.5);
  if (knee) t -= 0.1;
  return t - 0.04 * (1.0 - clamp(vLocal.y / 0.78, 0.0, 1.0)); // darker toward the floor
}
// every desk's drawer pedestal: two seams ruled across its front (three drawers), each drawer with a short pull;
// the screen's display: a few ragged lines of text
float ruleAt(float e, float wpx);
float drawerInk(vec3 N){
  float px = uRailPx / 1.25;
  if (vLocal.y > uDeskTop + 0.002){
    vec3 l = vLocal - vec3(0.0, uDeskTop, 0.0);
    if (N.z < 0.5 || l.z > 0.0) return 0.0;
    float u = (l.x - SCREEN.x) / (SCREEN_HW - 0.05), v = (l.y - SCREEN.y - 0.04) / 0.026;
    float ri = floor(v + 0.5);
    float len = 0.85 - 0.5 * fract(ri * 0.618 + 0.21);
    float inRow = step(0.0, ri) * step(ri, 4.0) * step(-0.95, u) * step(u, -0.95 + 1.9 * len);
    return inRow * ruleAt((v - ri) * 0.026, 1.1 * px) * 0.8;
  }
  if (N.z < 0.5 || vLocal.x > -0.255 || vLocal.y > 0.635 || vLocal.z < 0.4) return 0.0;
  float seam = max(ruleAt(vLocal.y - 0.22, 1.1 * px), ruleAt(vLocal.y - 0.43, 1.1 * px));
  float py = vLocal.y < 0.22 ? 0.16 : vLocal.y < 0.43 ? 0.37 : 0.57;
  float pull = (1.0 - smoothstep(0.07, 0.08, abs(vLocal.x + 0.5))) * ruleAt(vLocal.y - py, 2.2 * px);
  return max(seam, pull);
}

// a near wall shelf's cabinet: on its fronts two doors, each an inset panel with a short pull by the middle seam; its
// sides one panel each (desk-local units, before the shelf's scale)
float shelfInk(vec3 N){
  if (abs(N.y) > 0.5 || vLocal.y > -0.05) return 0.0;
  float px = uRailPx / 1.25;
  float f = shelfF();
  bool front = abs(N.z) >= abs(N.x);
  float u = front ? vLocal.x : vLocal.z;                 // across the face
  float ink;
  if (front){
    float side = sign(u + 1e-4);
    ink = ruleAt(u, 1.0 * px);                           // the seam between the doors
    float e = max(abs(u - side * 0.44) - 0.36, abs(f - 0.5) - 0.38);
    ink = max(ink, 0.8 * ruleAt(e, 1.0 * px));           // each door's inset panel
    ink = max(ink, (1.0 - smoothstep(0.1, 0.12, abs(f - 0.4))) * ruleAt(u - side * 0.11, 2.2 * px));   // its pull
  } else {
    ink = 0.8 * ruleAt(max(abs(u) - 0.48, abs(f - 0.5) - 0.38), 1.0 * px);
  }
  return ink;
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

void main(){
  vec3 N = normalize(vNormalL);
  vec4 markC = vec4(0.0);   // a near desk's mark in its true colours (rgb, coverage)
#ifdef MARK_FLAT
  // flat marks (?desk=cylinder): metres on the desk's top, its z faces and its x faces, upright for the viewer
  // (local units are pre-scale and the shelf's slab is drawn from SHELF_LO, so both are undone here)
  float yd = vShelf > 0.5 ? mix(SHELF_LO + SHELF_BOARD_T, uDeskTop, clamp((vLocal.y + 0.5) / 0.4, 0.0, 1.0)) : vLocal.y;
  float cy = vShelf > 0.5 ? 0.5 * (SHELF_LO + uDeskTop) : 0.32;
  float mR = vShelf > 0.5 ? 0.4 : 0.22;
  vec2 tc = vec2(0.36, 0.3) * (1.0 - vShelf);
  vec2 pT = vec2((vLocal.x - tc.x) * vScale.x, -(vLocal.z - tc.y) * vScale.z) / mR * vFlip;
  vec2 pZ = vec2(vLocal.x * vScale.x * vMarkS.x, (yd - cy) * vScale.y) / mR * vFlip;
  vec2 pX = vec2(-vLocal.z * vScale.z * vMarkS.y, (yd - cy) * vScale.y) / mR * vFlip;
  vec2 gTx = dFdx(pT), gTy = dFdy(pT), gZx = dFdx(pZ), gZy = dFdy(pZ), gXx = dFdx(pX), gXy = dFdy(pX);
#endif
  float lam = max(dot(N, normalize(uLight)), 0.0);
  float t = 0.5;
  vec3 paper = uPaper;
  float dist = length(vWorld - cameraPosition);
  float rule = 0.0;      // extra ink drawn as solid rules (floor tiles, district boundaries)
  float dcol = vKind == 4 || vKind == 2 || vKind == 5 ? vCol : -1.0;   // column coordinate for the district tint, <0 = none
  float ownRule = 0.0, ownClear = 0.0;                   // your desk's extra rules (ink) and highlights (paper)
  float fWash = 0.0, fRule = 0.0, fStr = 1.0; vec4 fMark = vec4(0.0);  // ?tool=: the focused column as ruled into the drum surface (0 when off)
  bool own = (vKind == 0 || vKind == 3) && abs(vDrum.y) < 1.8 && abs(vDrum.x - uZ0) < 1.6;   // your desk
  // ?tool=<slug> (focus.js): that tool's column of desks prints lighter, in its district's own ink. 0 when off.
  float fcol = (vKind == 0 || vKind == 3 || vKind == 5) && !own && vCol >= 0.0 ? uFocus.y * step(abs(vCol - uFocus.x), 0.5) : 0.0;

  if (vKind == 1){
    // drum surface: desk shadows and a tile grid on the floor
    float z = vLocal.z;
    float s = vLocal.x - twistAt(z);
    float col = floor(s / uSpS + 0.5);
    float x = s - col * uSpS;
    float row = floor((uZ0 - z) / uSpZ + 0.5);
    float dzr = z - (uZ0 - row * uSpZ);
    float inRow = step(-uRowsBehind - 0.5, row) * step(row, uRows) * (1.0 - step(abs(col), 0.5) * step(row, -0.5) * step(-3.5, row));
    vec2 foot = (abs(col) < 0.5 && abs(row) < 0.5) ? vec2(uOwn) : DESK_FOOT;
    vec2 q = abs(vec2(x, dzr)) - vec2(0.97, 0.66) * foot;
    float under = (1.0 - smoothstep(-0.05, 0.25, max(q.x, q.y))) * inRow * (1.0 - shelfCol(phiOf(colS(col)))) * (1.0 - bandCol(phiOf(colS(col))));
    t = 0.7 - 0.34 * under;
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
    // ?tool=<slug> (focus.js): the focused column is ruled into the plate itself, so it reads wherever its desks are
    // small, overhead or not drawn at all: a hand-laid wash across the column, a firm rule down each edge, and the
    // tool's own mark printed in colour on every row. The mark's up is the way a reader looks along the hall.
    if (uFocus.y > 0.0){
      float dc = col - uFocus.x; dc -= uCols * floor(dc / uCols + 0.5);
      float inCol = (1.0 - step(0.5, abs(dc))) * inRow;
      float edge = (0.47 * uSpS - abs(x)) / max(fwidth(x), 1e-5);   // px from the column's edge rule
      float rw = 1.7 * uRailPx;
      fRule = (1.0 - smoothstep(0.5 * rw - 0.5, 0.5 * rw + 0.7, abs(edge))) * inCol;
      float th = phiOf(vLocal.x);
      vec2 mp = vec2(x * cos(th) + dzr * sin(th), x * sin(th) - dzr * cos(th)) / 1.25;
      vec2 mgx = dFdx(mp), mgy = dFdy(mp);
      float ext = 2.0 / max(max(abs(mgx.x) + abs(mgy.x), abs(mgx.y) + abs(mgy.y)), 1e-6);   // the mark's smaller extent on screen, px
      vec4 m = markTex(markFor(uFocus.x, 0.0), mp, mgx, mgy);
      // a column whose desks are drawn carries the mark on them already: the plate itself prints it only where no desk
      // stands (the bare band where the floor turns into the wall, and the wall columns that carry no shelf)
      float ph0 = phiOf(colS(uFocus.x));
      float bare = max(bandCol(ph0), shelfCol(ph0) * step(0.5, mod(uFocus.x, 2.0)));
      fMark = vec4(m.rgb / max(m.a, 1e-3), m.a * smoothstep(9.0, 22.0, ext) * inCol * bare);
      fWash = inCol;
      fStr = mix(1.0, 0.45, 1.0 - step(0.3, abs(ph0)));   // a floor column's desks read already: the plate only underlines it
    }
  } else if (vKind == 2){
    t = 0.985;
    paper = uSheetPaper;
  } else if (vKind != 4 && vKind != 5){
    t = faceTone(N, lam, own);
    if (vCol >= 0.0 && !own) dcol = vCol;
    if (own) ownDetail(N, t, ownRule, ownClear);
    // a shelf's underside takes its lamp's heartbeat and the signing ring
    if (vShelf > 0.5 && N.y > 0.5) t += 0.55 * max(vPool - 0.2, 0.0);
    if (vKind == 0 && N.y > 0.5 && vLocal.y > 0.7 && vShelf < 0.5){
      // the lamp pool: bare paper under the lamp, closer contours toward the desk's edges; when the desk's
      // heartbeat (or the signing ring) passes, the pool spreads over the whole top and fills back in
      float d = length(vLocal.xz - (own ? vec2(0.55, -0.1) : vec2(0.2, -0.12)));
      float pool = exp(-d * d / (own ? 0.12 : 0.16));
      float wide = exp(-d * d / (own ? 0.3 : 0.9));
      t += 0.3 * pool - 0.04 + (own ? 0.0 : 1.1 * max(vPool - 0.2, 0.0) * wide);
      // the lane above casts a moving shadow of sheets on the desk top (offset along the light)
      if (vCol >= 0.0){
        vec2 off = (uLaneH - uDeskTop) * vec2(uLight.x, uLight.z) / uLight.y;
        float lc = laneCoord(vCol, vDrum.x + off.y);
        float along = abs(fract(lc) - 0.5) * uSp;
        float cover = (1.0 - smoothstep(0.22, 0.3, abs(vLocal.x + off.x - uLaneX))) * (1.0 - smoothstep(0.28, 0.36, along));
        // your lane's sheets lie on your own desk, so they cast nothing across it; and a sheet past the cut (delivered,
        // or stood in for by the waiting sheet) is not there to cast one anywhere
        if (vCol < 0.5 && (own || vDrum.x > uZ0 - 0.6 || vDrum.x + off.y + (fract(lc) - 0.5) * uSp > uYourCut)) cover = 0.0;
        // only where the lane above shows its sheets (near you only your own lane does; overhead every third)
        if (vCol > 0.5) cover *= smoothstep(6.0, 14.0, dist) * laneShown(vCol);
        t -= 0.3 * cover;
      }
    }
  }

  // walls and sky lighten toward the top of the drum, so overhead reads as paper with fine lines;
  // desks keep most of their contrast up there, so they hang as engraved shelves
  float up = clamp((vWorld.y + uRw) / (2.0 * uRw), 0.0, 1.0);
  float tBase = t;
  if (vKind == 1) t += 0.08 * smoothstep(0.03, 0.6, up) + 0.1 * vWall;   // the walls stay a light engraved plate
  // aerial perspective: the hall lightens with distance, the far end is bare paper
  t += 0.32 * smoothstep(4.0, 45.0, dist) * (1.0 - (vKind == 1 ? 0.85 : 0.6) * vWall);

  // the signing ring: a band of cleared lamp pools running out from your desk; its leading edge is a fine
  // ink rule on the bare paper it leaves, so it reads all the way down the drum
  float ringRule = 0.0, ringBand = 0.0;
  if (uRingFront >= 0.0){
    float d = length(vec2(wrapS(vDrum.y - uRingO.x * uSpS), vDrum.x - (uZ0 - uRingO.y * uSpZ)));
    float bw = mix(3.0, 8.0, smoothstep(5.0, 60.0, uRingFront));
    float x = (d - uRingFront) / bw;
    ringBand = uRingGlow * exp(-x * x) * smoothstep(0.0, 0.15, uRingAmp);
    t += uRingAmp * exp(-x * x) * mix(1.0, 1.7, smoothstep(8.0, 40.0, uRingFront));
    float lead = abs(d - (uRingFront + 1.1 * bw)) / max(fwidth(d), 1e-4);
    float rw = mix(1.0, 0.4, smoothstep(10.0, 60.0, uRingFront)) * uRailPx;   // thins as it travels away
    ringRule = (1.0 - smoothstep(0.5 * rw, 0.5 * rw + 1.0, lead)) * smoothstep(0.02, 0.12, uRingAmp)
             * smoothstep(2.0, 6.0, uRingFront);
  }

  // the first moments: the plate prints outward from your desk, lines thinning in from bare paper
  float unprinted = 0.0;
  if (uReveal < 5e3){
    float d = length(vec2(wrapS(vDrum.y), vDrum.x - uZ0));
    unprinted = smoothstep(uReveal - 0.25 * uReveal - 2.0, uReveal + 2.0, d);
    t += 0.9 * unprinted;
  }

  // vignette as rising line density toward the frame edges
  vec2 sp = gl_FragCoord.xy / uRes;
  float vg = length((sp - 0.5) * vec2(1.0, 0.85));
  t -= 0.12 * smoothstep(0.45, 0.8, vg) * (1.0 - 0.7 * vWall);

  // the vault: above the vanishing point, within ~35 deg of the view axis, the plate is left as bare paper
  // with only faint lines (the quiet cream drum behind the headline)
  vec2 dv = (gl_FragCoord.xy - (uVP * 0.5 + 0.5) * uRes) / uFocal;
  // centred on the drum's axis, which rises up and to the left of the vanishing point (your lane is right of centre)
  float cx = abs(dv.x + 0.55 * dv.y);
  float cone = uCone * smoothstep(0.85 * dv.y + 0.1, 0.62 * dv.y + 0.03, cx) * smoothstep(0.0, 0.12, dv.y);
  if (vKind != 2) t += 0.9 * cone;

  // paper behind the copy and under the nav: shown as light, the way an engraver does it,
  // by thinning the lines to bare paper rather than greying them
  float clr = uClearAmt * clearMask(gl_FragCoord.xy, uClearRect, 120.0 * uRailPx / 1.25);
  float yTop = uRes.y - gl_FragCoord.y;
  // a long soft feather, so the clearing under the nav never shows as an edge across the walls
  float navM = 1.0 - smoothstep(uNavBand - 20.0 * uRailPx / 1.25, uNavBand + 160.0 * uRailPx / 1.25, yTop);
  t += uClearLift * clr + 0.25 * navM;
  t += fcol * (0.12 - 0.34 * uTint);   // lighter among the dark near desks, darker among the light risen walls
  float clrAll = max(max(max(clr, 0.75 * navM), unprinted), cone);
  float lift = t - tBase;   // everything added on top of the face's own shading
  t = clamp(t, 0.0, 1.0);

  // distance: lines thin and fade into paper; far geometry falls back to mean tone
  float fade = exp(-pow(dist / uFadeDist, 1.35));
  float ink = 0.0;
  if (vKind == 0 || vKind == 3){
    // Small desks keep the same field and soften their individual facial tones.
    float det = smoothstep(1.2, 3.0, vPxM);
    float tFar = clamp(mix(tBase, 0.5, 0.5) + lift, 0.0, 1.0);
    float pitch = uPitch * (own ? 1.3 : 1.0 + 0.55 * vWall);
    ink = contourInk(vWorld, mix(tFar, t, det), pitch);
    ink = max(ink * (1.0 - ownClear), ownRule);
    // engraver contour lines on box edges, dropped once a desk is under ~10 px
    vec2 fwu = max(fwidth(vUv), vec2(1e-6));
    vec2 ed = min(vUv, 1.0 - vUv) / fwu;
    if (vKind == 3){
      ed.x = 1e3;
      // the lamp's cap gets an ink rim round its ellipse
      if (N.y > 0.5){
        float rr = length(vLocal.xz - vec2(0.6, -0.32)) / 0.13;
        ed.y = (1.0 - rr) / max(fwidth(rr), 1e-5);
      }
    }
    float faceBig = smoothstep(5.0, 14.0, min(1.0 / fwu.x, 1.0 / fwu.y)) * smoothstep(5.0, 10.0, vPxM);
    ink = max(ink, (1.0 - smoothstep(0.35, 1.25, min(ed.x, ed.y))) * 0.9 * faceBig * (1.0 - 0.97 * clrAll) * (1.0 - cone));
    if (vKind == 0 && vShelf < 0.5 && !own) ink = max(ink, 0.85 * drawerInk(N) * smoothstep(18.0, 40.0, vPxM) * (1.0 - 0.8 * clrAll) * (1.0 - cone));
    if (vKind == 0 && vShelf > 0.5) ink = max(ink, 0.85 * shelfInk(N) * shelfNear() * (1.0 - 0.8 * clrAll) * (1.0 - cone));
#ifdef MARK_FLAT
    // the seed tool's mark on one face of every desk but yours (the face chosen per desk in deskVert): a white
    // outlined cut-out at rest, its true colours as the colour run or your hand reaches it (colour-glsl.js), fading
    // into the desk surface under ~18 px across
    if (vKind == 0 && !own){
      bool shelf = vShelf > 0.5;
      bool fTop = N.y > 0.5 && (shelf ? vLocal.y < -0.05 : vLocal.y > 0.7);
      bool fZ = abs(N.z) > 0.5 && sign(N.z) == vMarkS.x && (shelf ? abs(vLocal.z) > 0.5 && vLocal.y < -0.05 : abs(vLocal.z) < 0.6 && vLocal.y < 0.62);
      bool fX = abs(N.x) > 0.5 && sign(N.x) == vMarkS.y && (shelf ? abs(vLocal.x) > 0.8 && vLocal.y < -0.05 : abs(vLocal.x) < 0.8 && vLocal.y < 0.62);
      if (fTop || fZ || fX){
        vec2 mp = fTop ? pT : fZ ? pZ : pX;
        vec2 gx = fTop ? gTx : fZ ? gZx : gXx, gy = fTop ? gTy : fZ ? gZy : gXy;
        float w = fTop ? vMarkW.x : fZ ? vMarkW.y : vMarkW.z;
        float px = 2.0 / max(abs(gx.x) + abs(gy.x), 1e-5);
        float vis = w * smoothstep(12.0, 28.0, px) * (1.0 - 0.9 * clrAll) * (1.0 - cone);
        if (vis > 0.0){
          float ck = vLogoFlash.x;
          vec3 o = markOutline(vMark, mp, gx, gy, MARK_RULE);
          float cut = smoothstep(0.35, 0.65, o.x) * vis * (1.0 - ck);
          ink = max(ink * (1.0 - cut), 0.95 * o.y * cut);
          paper = mix(paper, uSheetPaper, cut);
          vec4 m = ck > 0.002 ? markTex(vMark, mp, gx, gy) : vec4(0.0);
          markC = vec4(m.rgb / max(m.a, 1e-3), 0.95 * m.a * vis * ck);
        }
      }
    }
#endif
  } else if (vKind == 1){
    ink = contourInk(vWorld, t, uPitch * (1.0 + 0.55 * vWall));
    ink = max(ink, rule * (1.0 - 0.85 * max(max(clr, 0.75 * navM), unprinted)) * (1.0 - 0.75 * cone));
  }
  float mean = contourWeight(t);
  ink = mix(ink, mean, smoothstep(0.35, 1.2, dist / uFadeDist));
  // above the vanishing point on screen the converging tiers thin to paper with distance, so they never gather into
  // a sunburst over the flight (a phone's tall frame is mostly that)
  float alpha = fade * (1.0 - 0.88 * uVault.x * smoothstep(0.04, 0.45, dv.y) * smoothstep(uVault.y, 4.0 * uVault.y, dist));

  vec3 inkCol = mix(uInk, uInkDeep, smoothstep(0.14, 0.03, t));
  // districts: each prints its lines partly in its own second ink, and washes its paper very lightly
  float tw = max(dcol >= 0.0 && !own ? uTint : 0.0, 0.85 * fcol);
  vec3 dInk = DINK[int(districtOf(dcol >= 0.0 ? dcol : vCol))];
  inkCol = mix(inkCol, dInk * 0.82, 0.5 * tw);
  // (far up the walls and over the vault the wash thins out, so the converging tiers read as drawn lines, not a sunburst)
  float farWall = 0.75 * vWall * smoothstep(25.0, 80.0, dist);
  paper = mix(paper, mix(uPaper, dInk, 0.26), tw * fade * (vKind == 2 ? 0.0 : 1.0) * (1.0 - clrAll) * (1.0 - farWall));
  // a desk whose mark is lit takes a wash of its mark's colour in step with it, under its own ink lines
  if ((vKind == 0 || vKind == 3) && !own && vLogoFlash.y > 0.0) paper = mix(paper, uWash[int(vMark)].rgb, DESK_WASH * vLogoFlash.y * (1.0 - clrAll));

  if (vKind == 5){
    // The mark stands as a cut-out of its own silhouette. At rest it is white paper, the sheet's white, ruled round
    // its edge and through its inner strokes in the world's ink. As the colour run reaches it, or your hand
    // (colour-glsl.js), the full mark shows in its true colours.
    vec2 lp = (vUv * 2.0 - 1.0) * vLocal.x;
    vec2 gx = dFdx(lp), gy = dFdy(lp);
    float ck = max(vLogoFlash.x, vLogoFlash.y * (1.0 - smoothstep(70.0, 140.0, dist)));   // ?tool=: the focused column keeps its colours far out
    vec3 o = markOutline(vMark, lp, gx, gy, MARK_RULE);
    vec4 m = ck > 0.002 ? markTex(vMark, lp, gx, gy) : vec4(0.0);
    // the cut, anti-aliased in screen space: coverage over the half-way line, about one pixel wide
    float cut = mix(o.x, m.a, ck);
    float cutA = clamp((cut - 0.5) / max(fwidth(cut), 1e-4) + 0.5, 0.0, 1.0);
    if (cutA < 0.004) discard;
    vec3 c = mix(uInkDeep, uSheetPaper, 0.3 + 0.6 * smoothstep(10.0, 55.0, dist));    // the slab's edge and foot
    if (vPool < 0.5){
      // far and small marks settle into the field: the white gives way to the paper round it, the drawing to the
      // scene's own mean tone, as every other surface does at that distance
      float settle = max(smoothstep(0.35, 1.2, dist / uFadeDist), 1.0 - smoothstep(5.0 * MARK_RULE, 9.0 * MARK_RULE, o.z));
      float tl = clamp(0.3 + (t - 0.5) + 0.25 * vWall, 0.0, 1.0);
      // overhead at the landing (the shelves round the headline) the marks stay quiet: a little whiter than the paper,
      // drawn in a lighter ink, so the copy's area stays calm; they come up to full strength as the camera rises
      float quiet = vWall * uCone * (1.0 - ck);
      vec3 face = mix(uSheetPaper, paper, max(settle, 0.75 * quiet) * (1.0 - ck));
      // the drawing hands over to the true colours as the mark takes them, so it reads as the plain brand mark
      float e = mix(0.95 * o.y, min(contourWeight(tl), 0.3), settle) * (1.0 - ck) * (1.0 - 0.5 * quiet);
      c = mix(mix(face, inkCol, clamp(e, 0.0, 1.0)), m.rgb / max(m.a, 1e-3), 0.92 * ck);
    }
    c = mix(paper, c, alpha);
    pc_fragColor = vec4(mix(c, uPaper, 0.98 * clrAll), cutA);
    return;
  }

#ifdef RAIL
  // a ledger rule: solid ink, about uRailPx wide, thinning with distance like everything else
  float cov = 1.0 - smoothstep(0.5 * uRailPx - 0.5, 0.5 * uRailPx + 0.6, abs(vAcross));
  float near = smoothstep(0.6, 3.0, vPxM);           // thins away once the lane is far
  float chain = 1.0;
  // the chains' strings overhead keep full strength and are never cleared by the vault
  bool chainRail = vCol > 0.5;
  float clrR = chainRail ? max(max(clr, 0.75 * navM), unprinted) : clrAll;
  float ra = cov * alpha * chain * (1.0 - 0.8 * clrR) * (chainRail ? 0.85 : 0.8 - 0.5 * vWall) * mix(0.35, 1.0, near);
  if (vCol > 0.5) ra *= smoothstep(5.0, 14.0, dist);   // the chains' strings start some way off, never at the eye
  ra *= vPool > 0.5 ? 0.8 * smoothstep(4.0, 12.0, vPxM) : 1.0;   // junction hops: near lanes only
  pc_fragColor = vec4(mix(uInk, dInk, 0.7 * tw), clamp(ra, 0.0, 1.0));
  return;
#endif

  vec3 col = mix(paper, inkCol, clamp(ink * alpha, 0.0, 1.0));
  col = mix(col, markC.rgb, markC.a * alpha);
  if (vKind == 1 && uFocus.y > 0.0){
    // the focused column's wash (multiplied over the paper), its edge rules in the district's own ink, its marks in colour
    vec3 fi = DINK[int(districtOf(uFocus.x))];
    float ff = uFocus.y * fStr * (1.0 - 0.9 * clrAll) * (1.0 - smoothstep(150.0, 600.0, dist));
    col = mix(col, col * clamp(mix(vec3(1.0), fi * 1.3, 0.55), 0.0, 1.0), 0.8 * fWash * ff);
    col = mix(col, mix(fi, uInkDeep, 0.35), fRule * ff);
    col = mix(col, fMark.rgb, fMark.a * ff);
  }

  if (vKind == 2){
    vec2 uv = vUv;
    vec2 fw = max(fwidth(uv), vec2(1e-5));
    vec2 e = min(uv, 1.0 - uv) / fw;
    float ext = min(1.0 / fw.x, 1.0 / fw.y);            // the sheet's smaller on-screen extent, px
    // the chains overhead (the only sheets up the walls) are bold inked cards: the vault never clears them
    bool chainSheet = uLaneSheet > 0.5 && vWall > 0.5;
    // on the landing (uCone) the chains also give way to the copy, so none crosses the headline
    float chainClr = max(max(0.75 * navM, unprinted), clr);
    float sa = alpha * (1.0 - (chainSheet ? 0.92 * chainClr : 0.7 * clrAll));
    if (uVermOn > 0.5){
      // the waiting sheet's quad runs past its far edge so the vermilion tab can sit proud of it
      vec2 tabUV = (uv - vec2(0.73, 0.74)) / vec2(0.14, 0.34);
      bool inTab = all(greaterThanEqual(tabUV, vec2(0.0))) && all(lessThanEqual(tabUV, vec2(1.0)));
      // (the tab slides out as it prints in)
      if (uv.y > 1.0 && (!inTab || uv.y > 1.0 + 0.08 * uVermInk)) discard;
      e.y = abs(1.0 - uv.y) / fw.y;
      e.y = min(e.y, uv.y / fw.y);
    }
    float edge = (1.0 - smoothstep(0.6, 1.7, min(e.x, e.y))) * mix(0.3, 1.0, smoothstep(3.0, 10.0, ext));
    col = mix(col, mix(uInkDeep, dInk, 0.6 * tw), clamp(edge, 0.0, 1.0) * sa);
    // lane sheets give way to the paper behind the copy (the chains only to the nav)
    if (uLaneSheet > 0.5) col = mix(col, uPaper, chainSheet ? 0.95 * max(0.75 * navM, clr) : 0.85 * max(clr, 0.75 * navM));
    // tiny far sheets overhead merge into the engraved field (the rails carry the lanes there);
    // lanes within ~80 m keep their sheets, so the wall shows chains of paper
    float tiny = (1.0 - smoothstep(3.0, 9.0, ext)) * vWall * smoothstep(60.0, 110.0, dist);
    vec3 field = mix(uPaper, uInk, contourInk(vWorld, clamp(0.64 + lift, 0.0, 1.0), uPitch * (1.0 + 0.55 * vWall)) * alpha);
    col = mix(col, field, tiny * 0.8);
    if (uVermOn > 0.5){
      // a solid square tab on the far right corner, standing proud of the edge: the thing that needs you
      vec2 tq = (uv - vec2(0.73, 0.74)) / vec2(0.14, 0.34);
      vec2 td = min(tq, 1.0 - tq) / max(fwidth(tq), vec2(1e-5));
      float tab = clamp(min(td.x, td.y) + 0.5, 0.0, 1.0);
      // a few ruled lines of text, ragged at the right, in ink
      float rows = (0.66 - uv.y) / 0.09;
      float ri = floor(rows + 0.5);
      float rEnd = 0.84 - 0.22 * fract(ri * 0.618 + 0.3);
      float ly = abs(rows - ri) * 0.09 / fw.y;
      float text = (1.0 - smoothstep(0.5, 1.3, ly)) * step(0.0, ri) * step(ri, 4.0) * step(0.15, uv.x) * step(uv.x, rEnd);
      col = mix(col, uInk, 0.75 * text * uVermInk);
      // the mark of the tool it came from (billing: Nectar), top left
      vec2 sp = (uv - vec2(0.22, 0.83)) * vec2(0.46, 0.58) / 0.06;
      col = mix(col, uInk, 0.9 * markInk(0.0, sp, dFdx(sp), dFdy(sp)) * uVermInk);
      col = mix(col, uVerm, tab * uVermInk);
    }
    pc_fragColor = vec4(col, 1.0);
    return;
  }
  // the ring's rule never crosses the vault or the copy: there the cleared lamps carry it
  col = mix(col, uRingInk, 0.55 * ringBand * (1.0 - clrAll));
  col = mix(col, uInk, 0.85 * ringRule * alpha * (1.0 - clrAll));
  pc_fragColor = vec4(col, 1.0);
}
`;
