// The desk world's fragment shader: one continuous world contour field (contours.js) over the floor, the drum and
// the desks, the paper's own printed rules, and the tool marks as white outlined cut-outs (mark-glsl.js).
import { inkHead } from './ink-head.js';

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
  bool own = (vKind == 0 || vKind == 3) && abs(vDrum.y) < 1.8 && abs(vDrum.x - uZ0) < 1.6;   // your desk

  if (vKind == 1){
    t = drumTone(dcol, rule);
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

  // the lever (lit.js): an unlit district is a crisp pencil drawing with no colour at all; a lit one prints
  // heavier, and heavier still once everything is handed over
  float lcol = vKind == 1 ? dcol : (vCol >= 0.0 ? vCol : 0.0);
  float L = litLevel(lcol, dist);
  float Lband = litBand(lcol, dist);
  float A = uAll * L;
  t -= 0.12 * A;
  float dBlast = length(vec2(wrapS(vDrum.y), vDrum.x - uZ0));
  float blast = blastAt(dBlast);

  // walls and sky lighten toward the top of the drum, so overhead reads as paper with fine lines;
  // desks keep most of their contrast up there, so they hang as engraved shelves
  float up = clamp((vWorld.y + uRw) / (2.0 * uRw), 0.0, 1.0);
  float tBase = t;
  if (vKind == 1) t += 0.08 * smoothstep(0.03, 0.6, up) + 0.1 * vWall;   // the walls stay a light engraved plate
  // aerial perspective: the hall lightens with distance, the far end is bare paper
  // (the pencil drawing keeps its detail to the horizon: it lightens less)
  // (a lit hall lightens a little more, but never so much that a lit desk loses its ink)
  t += mix(0.22, 0.3, L) * smoothstep(4.0, 45.0, dist) * (1.0 - (vKind == 1 ? 0.85 : 0.6) * vWall);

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
  float clrAll = max(max(max(clr, 0.75 * navM), unprinted), cone);
  float lift = t - tBase;   // everything added on top of the face's own shading
  t = clamp(t, 0.0, 1.0);

  // distance: lines thin and fade into paper; far geometry falls back to mean tone
  // (unlit, the desks give way to paper sooner and the rules run on alone, so the far end resolves to a point)
  float fade = exp(-pow(dist / (uFadeDist * mix(0.85, 1.35, L)), 1.6));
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
    ink = max(ink, rule * (1.0 - 0.85 * max(max(clr, 0.75 * navM), unprinted)) * (1.0 - 0.75 * cone));
  }
  float mean = contourWeight(t);
  // far desks settle to a light, even tone (not a grey fog), so the far end reads as clean paper the rules run into
  ink = mix(ink, 0.45 * mean, smoothstep(0.35, 1.2, dist / (uFadeDist * mix(0.85, 1.35, L))));
  float alpha = fade;

  vec3 inkCol = mix(uInk, uInkDeep, smoothstep(0.14, 0.03, t));
  // districts: each prints its lines partly in its own second ink, and washes its paper very lightly
  float tw = dcol >= 0.0 && !own ? max(uTint, 0.75 * L) : 0.0;
  vec3 dInk = DINK[int(districtOf(dcol >= 0.0 ? dcol : vCol))];
  // at everything the district inks print a little deeper (the site's pastel range holds: no extra saturation)
  dInk = mix(dInk, dInk * 0.82, A);
  inkCol = mix(inkCol, dInk, (0.6 + 0.3 * A) * tw);
  inkCol = mix(PENCIL, inkCol, L);
  paper = mix(paper, mix(uPaper, dInk, 0.09), tw * fade * (vKind == 2 ? 0.0 : 1.0));
  // a handed-over district takes its pastel all the way to the horizon (it does not fade with distance as the lines do)
  // (and at everything a touch fuller, still a pastel on paper; the paper behind the copy stays clear)
  vec3 dp = DPASTEL[int(districtOf(lcol))];
  dp = mix(dp, satur(dp * 0.96, 1.3), A);
  if (vKind != 2 && !own) paper = mix(paper, dp, (0.55 + 0.22 * A) * L * (1.0 - clrAll));
  // a desk whose mark is lit takes a wash of its mark's colour in step with it, under its own ink lines
  if ((vKind == 0 || vKind == 3) && !own && vLogoFlash.y > 0.0) paper = mix(paper, uWash[int(vMark)].rgb, DESK_WASH * vLogoFlash.y * (1.0 - clrAll));

  if (vKind == 5){
    // The mark stands as a cut-out of its own silhouette. At rest it is white paper, the sheet's white, ruled round
    // its edge and through its inner strokes in the world's ink. As the colour run reaches it, or your hand
    // (colour-glsl.js), the full mark shows in its true colours.
    vec2 lp = (vUv * 2.0 - 1.0) * vLocal.x;
    vec2 gx = dFdx(lp), gy = dFdy(lp);
    float ck = vLogoFlash.x;
    vec3 o = markOutline(vMark, lp, gx, gy, MARK_RULE);
    vec4 m = ck > 0.002 ? markTex(vMark, lp, gx, gy) : vec4(0.0);
    // the cut, anti-aliased in screen space: coverage over the half-way line, about one pixel wide
    float cut = mix(o.x, m.a, ck);
    float cutA = clamp((cut - 0.5) / max(fwidth(cut), 1e-4) + 0.5, 0.0, 1.0);
    if (cutA < 0.004) discard;
    vec3 c = mix(mix(PENCIL, uInkDeep, L), uSheetPaper, 0.3 + 0.6 * smoothstep(10.0, 55.0, dist));    // the slab's edge and foot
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
    c = mix(c, uPaper, 0.92 * clrAll);
    pc_fragColor = vec4(mix(c, HOT, blast * (1.0 - 0.6 * clrAll)), cutA);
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
  // the rules outlast the desks: they run on, a hair wide, into the vanishing point, so the far end resolves to a point
  float railFade = max(alpha, exp(-pow(dist / (uFadeDist * 7.0), 1.35)));
  float ra = cov * railFade * chain * (1.0 - 0.8 * clrR) * (chainRail ? 0.85 : 0.8 - 0.5 * vWall) * mix(0.35, 1.0, near);
  if (vCol > 0.5) ra *= smoothstep(5.0, 14.0, dist);   // the chains' strings start some way off, never at the eye
  ra *= vPool > 0.5 ? 0.8 * smoothstep(4.0, 12.0, vPxM) : 1.0;   // junction hops: near lanes only
  pc_fragColor = vec4(mix(PENCIL, mix(uInk, dInk, 0.7 * tw), L), clamp(ra * mix(0.6, 1.0, L), 0.0, 1.0));
  return;
#endif

  vec3 col = mix(paper, inkCol, clamp(ink * alpha, 0.0, 1.0));
  col = mix(col, markC.rgb, markC.a * alpha);

  if (vKind == 2){
    vec2 uv = vUv;
    vec2 fw = max(fwidth(uv), vec2(1e-5));
    vec2 e = min(uv, 1.0 - uv) / fw;
    float ext = min(1.0 / fw.x, 1.0 / fw.y);            // the sheet's smaller on-screen extent, px
    // the chains overhead (the only sheets up the walls) are bold inked cards: the vault never clears them
    bool chainSheet = uLaneSheet > 0.5 && vWall > 0.5;
    // the chains (and every wall lane at everything) also give way to the copy, so none crosses the headline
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
    col = mix(col, mix(PENCIL, mix(uInkDeep, dInk, 0.6 * tw), L), clamp(edge, 0.0, 1.0) * sa);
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
      col = mix(col, mix(PENCIL, uVerm, L), tab * uVermInk);
    }
    pc_fragColor = vec4(mix(col, HOT, blast * (1.0 - 0.6 * clrAll)), 1.0);
    return;
  }
  // the ring's rule never crosses the vault or the copy: there the cleared lamps carry it
  col = mix(col, uInk, 0.85 * ringRule * alpha * (1.0 - clrAll));
  col = mix(col, mix(uSheetPaper, dInk, 0.45), min(0.75 * Lband, 0.95) * (1.0 - 0.8 * clrAll));
  col = mix(col, HOT, blast * (1.0 - 0.6 * clrAll));
  pc_fragColor = vec4(col, 1.0);
}
`;

