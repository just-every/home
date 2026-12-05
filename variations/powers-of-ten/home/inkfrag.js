// The desk world's fragment shader: one continuous world contour field (contours.js) over the floor, the drum and
// the desks, the paper's own printed rules, and the tool marks as white outlined cut-outs (mark-glsl.js).
// Composed from its head (inkfrag-head.js), the tone stage here, and the print stage (inkfrag-print.js).
// INK_LINES (ink-lines.js) is re-exported here for the page figures (kit/gl/ink.js imports it from this module).
import { inkHead } from './inkfrag-head.js';
import { inkPrint } from './inkfrag-print.js';
export { INK_LINES } from './ink-lines.js';

export const inkFrag = /* glsl */ `
${inkHead}
void main(){
  vec3 N = normalize(vNormalL);
  vec4 markC = vec4(0.0);   // a near desk's mark in its true colours (rgb, coverage)
#ifdef MARK_FLAT
  // flat marks (?desk=cylinder): metres on the desk's top, its z faces and its x faces, upright for the viewer
  // (local units are pre-scale and the shelf's slab is drawn from SHELF_LO, so both are undone here)
  float yd = vShelf > 0.5 ? SHELF_LO + (vLocal.y - 0.64) / 0.14 * (uDeskTop - SHELF_LO) : vLocal.y;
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
    float inRow = step(-0.5, row) * step(row, uRows);
    vec2 foot = (abs(col) < 0.5 && row < 0.5) ? vec2(uOwn) : DESK_FOOT;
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
  t += 0.42 * smoothstep(4.0 * uAir, 45.0 * uAir, dist) * (1.0 - (vKind == 1 ? 0.85 : 0.6) * vWall);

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
  float ruleInk = 0.0;   // the drum's ruled lines, which run on to the far end (below)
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
      // the lamp's cap gets an ink rim round its ellipse
      if (N.y > 0.5){
        float rr = length(vLocal.xz - vec2(0.6, -0.32)) / 0.13;
        ed.y = (1.0 - rr) / max(fwidth(rr), 1e-5);
      }
    }
    float faceBig = smoothstep(5.0, 14.0, min(1.0 / fwu.x, 1.0 / fwu.y)) * smoothstep(5.0, 10.0, vPxM);
    ink = max(ink, (1.0 - smoothstep(0.35, 1.25, min(ed.x, ed.y))) * 0.9 * faceBig * (1.0 - 0.8 * clrAll) * (1.0 - cone));
#ifdef MARK_FLAT
    // the seed tool's mark on one face of every desk but yours (the face chosen per desk in deskVert): a white
    // outlined cut-out at rest, its true colours as the colour run or your hand reaches it (colour-glsl.js), fading
    // into the desk surface under ~18 px across
    if (vKind == 0 && !own){
      bool shelf = vShelf > 0.5;
      bool fTop = N.y > 0.5 && (shelf || vLocal.y > 0.7);
      bool fZ = abs(N.z) > 0.5 && sign(N.z) == vMarkS.x && (shelf ? abs(vLocal.z) > 0.6 : abs(vLocal.z) < 0.6 && vLocal.y < 0.62);
      bool fX = abs(N.x) > 0.5 && sign(N.x) == vMarkS.y && (shelf ? abs(vLocal.x) > 0.8 : abs(vLocal.x) < 0.8 && vLocal.y < 0.62);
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
    ruleInk = rule * (1.0 - 0.85 * max(max(clr, 0.75 * navM), unprinted)) * (1.0 - 0.75 * cone);
    ink = max(ink, ruleInk);
  }
  float mean = contourWeight(t);
  ink = mix(ink, mean, smoothstep(0.35, 1.2, dist / uFadeDist));
  // The far end resolves to a point rather than a bloom of paper: the drum keeps a floor of its tone however far
  // it runs, and its ruled lines are never averaged away into the far field's mean tone, so they carry on, thinning,
  // and meet at the vanishing point. (The far desks still fade and are culled; they read smaller and lighter.)
  ink = max(ink, ruleInk);
  float alpha = vKind == 1 ? max(fade, FAR_TONE) : fade;
  // Far off, the drum is engraved as rays: its lines of constant perimeter position, which all run to the vanishing
  // point. They are thinned by halves as they crowd together on screen (each level fading out as the next takes
  // over), so they stay a few pixels apart however far they run and close to one point with ink all the way.
  if (vKind == 1){
    float u = (vLocal.x - twistAt(vLocal.z)) / (0.5 * uSpS);
    float uw = max(fwidth(u), 1e-5);
    float lv = log2(max(4.0 * uRailPx * uw, 1.0)), lf = floor(lv), la = lv - lf;
    float sp1 = exp2(lf + 1.0), sp0 = exp2(lf);
    float d1 = abs(fract(u / sp1 + 0.5) - 0.5) * sp1 / uw, d0 = abs(fract(u / sp0 + 0.5) - 0.5) * sp0 / uw;
    float rw = 0.7 * uRailPx;
    float c1 = 1.0 - smoothstep(0.5 * rw - 0.5, 0.5 * rw + 0.7, d1), c0 = 1.0 - smoothstep(0.5 * rw - 0.5, 0.5 * rw + 0.7, d0);
    float rays = max(c1, c0 * (1.0 - la)) * 0.6 * smoothstep(0.4, 1.0, dist / uFadeDist) * (1.0 - 0.9 * clrAll);
    ink = max(ink * alpha, rays) / max(alpha, 1e-3);
  }
  // a far desk that has faded to almost nothing is not drawn at all, so it never lays a patch of paper over the rays
  if ((vKind == 0 || vKind == 3) && fade < 0.06) discard;

${inkPrint}
}
`;
