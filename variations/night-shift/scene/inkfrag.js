// The desk world's fragment shader: one continuous world contour field (contours.js) over the floor, the drum and
// the desks, the paper's own printed rules, and the tool marks as white outlined cut-outs (mark-glsl.js).
// INK_LINES (ink-lines.js) is re-exported here for the page figures (kit/gl/ink.js imports it from this module).
import { common } from './glsl-common.js';
import { contours } from './contours.js';
import { markGlsl } from './mark-glsl.js';
import { RUN } from './colour-glsl.js';
export { INK_LINES } from './ink-lines.js';
import { faceFns, drumShade, sheetShade } from './ink-parts.js';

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
flat in float vSc;
flat in float vMark;
flat in vec3 vMarkW;
flat in vec2 vMarkS;
flat in vec3 vScale;
flat in float vFlip;
flat in float vNear;
uniform float uRailPx;      // device px of a ledger rule
#ifdef RAIL
in float vAcross;
#endif
${contours}
${markGlsl}
#define MARK_RULE (0.42 * uPitch)   // a mark's rules: the weight of the scene's own lines (about 1.5 px at DPR 1)
const float DESK_WASH = ${RUN.wash.toFixed(2)};   // how far a lit desk's paper takes its mark's pastel (colour-glsl.js)

${faceFns}
void main(){
  // night (night-glsl.js): the paper turns to navy ink and the drawn line to warm cream light
  float nN = nightAt(gl_FragCoord.xy);
  vec3 uPaper = mix(uPaper, N_PAPER, nN);
  vec3 uInk = mix(uInk, N_INK, nN);
  vec3 uInkDeep = mix(uInkDeep, 0.92 * N_INK, nN);
  vec3 uSheetPaper = mix(uSheetPaper, N_SHEET, nN);
  vec3 glow = vec3(0.0);   // lamplight added over the drawing at night
  float dayLamp = 0.0;     // your lamp lit by day (18:00, before you go home): a warm pool on your desk top
  vec3 N = normalize(vNormalL);
  vec4 markC = vec4(0.0);   // a near desk's mark in its true colours (rgb, coverage)
#ifdef MARK_FLAT
  // flat marks (?desk=cylinder): metres on the desk's top, its z faces and its x faces, upright for the viewer
  // (local units are pre-scale; a mark is the same share of its desk on the floor and on the wall's larger tiers)
  float yd = vLocal.y;
  float cy = 0.32;
  float mR = 0.22 * vSc;
  vec2 tc = vec2(0.36, 0.3);
  vec2 pT = vec2((vLocal.x - tc.x) * vScale.x, -(vLocal.z - tc.y) * vScale.z) / mR * vFlip;
  // the z faces carry it on the drawer pedestal, a little smaller (the pedestal is narrower than the desk)
  vec2 pZ = vec2((vLocal.x + 0.5) * vScale.x * vMarkS.x, (yd - cy) * vScale.y) / (0.72 * mR) * vFlip;
  vec2 pX = vec2(-vLocal.z * vScale.z * vMarkS.y, (yd - cy) * vScale.y) / mR * vFlip;
  vec2 gTx = dFdx(pT), gTy = dFdy(pT), gZx = dFdx(pZ), gZy = dFdy(pZ), gXx = dFdx(pX), gXy = dFdy(pX);
#endif
  float lam = max(dot(N, normalize(uLight)), 0.0);
  float t = 0.5;
  vec3 paper = uPaper;
  float dist = length(vWorld - cameraPosition);
  float rule = 0.0;      // extra ink drawn as solid rules (floor tiles, district boundaries)
  float dcol = vKind == 4 || vKind == 2 ? vCol : -1.0;   // column coordinate for the district tint, <0 = none
  float ownRule = 0.0, ownClear = 0.0;                   // your desk's extra rules (ink) and highlights (paper)
  float fWash = 0.0, fRule = 0.0, fStr = 1.0; vec4 fMark = vec4(0.0);  // ?tool=: the focused column as ruled into the drum surface (0 when off)
  float fillN = 0.0;   // a night desk's body drawn as a lit volume (below)
  bool own = (vKind == 0 || vKind == 3) && abs(vDrum.y) < 1.8 && abs(vDrum.x - uZ0) < 1.6;   // your desk
  // ?tool=<slug> (focus.js): that tool's column of desks prints lighter, in its district's own ink. 0 when off.
  float fcol = (vKind == 0 || vKind == 3) && !own && vCol >= 0.0 ? uFocus.y * step(abs(vCol - uFocus.x), 0.5) : 0.0;

  if (vKind == 1){
${drumShade}  } else if (vKind == 2){
    t = 0.985;
    paper = uSheetPaper;
  } else if (vKind != 4){
    t = faceTone(N, lam, own);
    if (nN > 0.0){
      // at night a desk is a dark block drawn by its edges, its top lit by its lamp; yours only while your lamp is on
      // a mid-distance wall desk (seen across its top) and a desk too small for its edge lines keep their body as a
      // dimly lit volume, so the pedestal, the leg and the top's thickness hold their shape against the dark floor;
      // the knee hole between them stays dark (set after the aerial lift below, which would otherwise empty it)
      bool kneeN = vLocal.x > -0.27 && vLocal.x < 0.67 && vLocal.y < 0.641 && (vLocal.z < -0.36 || abs(N.x) > 0.5);
      if (vKind == 0 && N.y < 0.5 && N.y > -0.5 && !own && !kneeN) fillN = nN * (1.0 - smoothstep(vSc > 1.05 ? 34.0 : 6.0, vSc > 1.05 ? 60.0 : 16.0, vPxM));   // a large near desk is drawn by its edges again
      float tn = N.y > 0.5 ? (own ? mix(0.92, 0.5, uOwnLamp) : 0.56) : 0.8 + 0.08 * lam;
      if (vKind == 3) tn = vLocal.y < 0.92 ? 0.85 : N.y > 0.5 ? 0.25 : 0.62;
      t = mix(t, tn, nN);
    }
    if (vCol >= 0.0 && !own) dcol = vCol;
    if (own) ownDetail(N, t, ownRule, ownClear);
    if (vKind == 0 && N.y > 0.5 && vLocal.y > 0.7){
      // the lamp pool: bare paper under the lamp, closer contours toward the desk's edges; when the desk's
      // heartbeat (or the signing ring) passes, the pool spreads over the whole top and fills back in
      float d = length(vLocal.xz - (own ? OWN_LAMP + vec2(-0.16, 0.12) : vec2(0.2, -0.12)));
      float pool = exp(-d * d / (own ? 0.12 : 0.16));
      float wide = exp(-d * d / (own ? 0.3 : 0.9));
      float poolT = 0.3 * pool - 0.04 + (own ? 0.0 : 1.1 * max(vPool - 0.2, 0.0) * wide);
      t += poolT * (1.0 - 2.0 * nN);   // by day the lamp clears the paper; at night it lights the lines
      // and at night it throws its own colour on the desk top (yours a warm white, while it is on)
      vec3 lc = own ? vec3(1.0, 0.8, 0.52) * uOwnLamp : mix(vec3(1.0, 0.82, 0.55), uWash[int(vMark)].rgb, 0.65);
      glow += lc * nN * (own ? 0.55 * exp(-d * d / 0.35) : 0.32 * pool + 0.25 * max(vPool - 0.2, 0.0) * wide);
      if (own) dayLamp = (1.0 - nN) * uOwnLamp * exp(-d * d / 0.4);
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
  t += 0.5 * smoothstep(4.0, 45.0, dist) * (1.0 - (vKind == 1 ? 0.85 : 0.6) * vWall);
  t = mix(t, min(t, 0.56 + 0.12 * lam), fillN);

  // the signing ring: a band of cleared lamp pools running out from your desk; its leading edge is a fine
  // ink rule on the bare paper it leaves, so it reads all the way down the drum
  float ringRule = 0.0;
  if (uRingFront >= 0.0){
    float d = length(vec2(wrapS(vDrum.y), vDrum.x - uZ0));
    float bw = mix(3.0, 8.0, smoothstep(5.0, 60.0, uRingFront));
    float x = (d - uRingFront) / bw;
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
  t -= 0.12 * smoothstep(0.45, 0.8, vg) * (1.0 - 0.7 * vWall) * (1.0 - 2.0 * nN);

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
    float pitch = uPitch * (own ? 0.8 : 1.0 + 0.55 * vWall);
    ink = contourInk(vWorld, mix(tFar, t, det), pitch);
    ink = max(ink * (1.0 - ownClear), ownRule);
    // engraver contour lines on box edges, dropped once a desk is under ~10 px
    vec2 fwu = max(fwidth(vUv), vec2(1e-6));
    vec2 ed = min(vUv, 1.0 - vUv) / fwu;
    if (vKind == 3){
      ed.x = 1e3;
      // each flat face of the lamp (the foot's top, the shade's crown and its mouth) gets an ink rim round its ellipse
      if (abs(N.y) > 0.5){
        float rr = length(vLocal.xz - vec2(0.6, -0.32)) / (vLocal.y > 1.0 ? 0.075 : vLocal.y > 0.9 ? 0.15 : 0.085);
        ed.y = (1.0 - rr) / max(fwidth(rr), 1e-5);
      }
    }
    float faceBig = smoothstep(5.0, 14.0, min(1.0 / fwu.x, 1.0 / fwu.y)) * smoothstep(5.0, 10.0, vPxM);
    ink = max(ink, (1.0 - smoothstep(0.35, 1.25, min(ed.x, ed.y))) * 0.9 * faceBig * (1.0 - 0.8 * clrAll) * (1.0 - cone));
    if (vKind == 0) ink = max(ink, 0.85 * drawerInk(N) * smoothstep(18.0, 40.0, vPxM) * (1.0 - 0.8 * clrAll) * (1.0 - cone));
#ifdef MARK_FLAT
    // the seed tool's mark on one face of every desk but yours (the face chosen per desk in deskVert): a white
    // outlined cut-out at rest, its true colours as the colour run or your hand reaches it (colour-glsl.js), fading
    // into the desk surface under ~18 px across
    if (vKind == 0 && !own){
      bool fTop = N.y > 0.5 && vLocal.y > 0.7;
      bool fZ = abs(N.z) > 0.5 && sign(N.z) == vMarkS.x && abs(vLocal.z) > 0.44 && abs(vLocal.z) < 0.6 && vLocal.x < -0.25 && vLocal.y < 0.62;
      bool fX = abs(N.x) > 0.5 && sign(N.x) == vMarkS.y && abs(vLocal.x) > 0.72 && abs(vLocal.x) < 0.8 && vLocal.y < 0.62;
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
          paper = mix(paper, uSheetPaper, cut * (1.0 - 0.55 * nN));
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
  float alpha = fade * vNear;

  vec3 inkCol = mix(uInk, uInkDeep, smoothstep(0.14, 0.03, t));
  // districts: each prints its lines partly in its own second ink, and washes its paper very lightly
  float tw = max(dcol >= 0.0 && !own ? uTint : 0.0, 0.85 * fcol);
  vec3 dInk = DINK[int(districtOf(dcol >= 0.0 ? dcol : vCol))];
  dInk = mix(dInk, mix(dInk, vec3(1.0, 0.95, 0.85), 0.55), nN);
  inkCol = mix(inkCol, dInk, 0.6 * tw);
  paper = mix(paper, mix(uPaper, dInk, 0.09), tw * fade * (vKind == 2 ? 0.0 : 1.0));
  // a desk whose mark is lit takes a wash of its mark's colour in step with it, under its own ink lines
  // 3:00: the desks round the broken one burn red, then settle green
  if ((vKind == 0 || vKind == 3) && !own && uFlare.z + uFlare.w > 0.0){
    float fn = clamp(flareNear(vCol, floor((uZ0 - vDrum.x) / uSpZ + 0.5)), 0.0, 1.0);
    float pulse = 0.6 + 0.4 * sin(uTime * 7.0);
    glow += fn * (vec3(1.0, 0.18, 0.08) * uFlare.z * pulse + vec3(0.3, 0.9, 0.45) * uFlare.w) * 0.6;
  }
  if ((vKind == 0 || vKind == 3) && !own && vLogoFlash.y > 0.0) paper = mix(paper, uWash[int(vMark)].rgb, DESK_WASH * vLogoFlash.y * (1.0 - clrAll) * (1.0 - 0.55 * nN));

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
  ra *= mix(1.0, 0.25 + 0.75 * lampsOnAt(length(vec2(wrapS(vDrum.y), vDrum.x - uZ0))), nN);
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

${sheetShade}  // the ring's rule never crosses the vault or the copy: there the cleared lamps carry it
  col = mix(col, uInk, 0.85 * ringRule * alpha * (1.0 - clrAll));
  if (vKind == 3 && nN > 0.0){
    // a lamp at night: its shade lit in its tool's colour (yours warm white, and only while it is on)
    vec3 lc = own ? vec3(1.0, 0.86, 0.6) : mix(vec3(1.0, 0.85, 0.6), uWash[int(vMark)].rgb, 0.7);
    float on = own ? uOwnLamp : lampsOnAt(length(vec2(wrapS(vDrum.y), vDrum.x - uZ0)));
    float shade = step(0.92, vLocal.y);   // only the shade lights: the foot and stem stay dark against it
    col = mix(col, lc * (N.y > 0.5 ? 1.15 : N.y < -0.5 ? 1.3 : 0.62), 0.85 * shade * nN * on * alpha * (1.0 - 0.9 * max(clr, 0.75 * navM)));   // dark behind the copy and the nav
  }
  col += glow * alpha * (1.0 - 0.8 * clrAll) * (own ? 1.0 : lampsOnAt(length(vec2(wrapS(vDrum.y), vDrum.x - uZ0))));
  // by day your lit lamp is a warm shade and a pool of warm light on the paper; it goes out when you go home
  if (own && nN < 1.0){
    if (vKind == 3 && vLocal.y > 0.92) col = mix(col, N.y > 0.5 ? vec3(1.0, 0.97, 0.86) : mix(vec3(1.0, 0.84, 0.52), col, 0.25), 0.9 * (1.0 - nN) * uOwnLamp * alpha);
    col = mix(col, col * vec3(1.0, 0.86, 0.6) + vec3(0.1, 0.06, 0.0), 0.75 * dayLamp * alpha);
  }
  col = mix(uPaper, col, vNear);   // a wall desk fading in (wallNearK) comes up out of the bare paper, wash and all
  pc_fragColor = vec4(col, 1.0);
}
`;
