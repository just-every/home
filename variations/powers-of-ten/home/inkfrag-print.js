// The desk world's fragment shader, its last stage: with the tone (t), ink and fade worked out (inkfrag.js), print
// it: the districts' second inks and washes, lit desks' washes, the marks, the ledger rules and the signing ring.
export const inkPrint = /* glsl */ `
  vec3 inkCol = mix(uInk, uInkDeep, smoothstep(0.14, 0.03, t));
  // districts: each prints its lines partly in its own second ink, and washes its paper very lightly
  float tw = max(dcol >= 0.0 && !own ? uTint : 0.0, 0.85 * fcol);
  vec3 dInk = DINK[int(districtOf(dcol >= 0.0 ? dcol : vCol))];
  inkCol = mix(inkCol, dInk, 0.6 * tw);
  paper = mix(paper, mix(uPaper, dInk, 0.09), tw * fade * (vKind == 2 ? 0.0 : 1.0));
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
    pc_fragColor = vec4(mix(c, uPaper, 0.92 * clrAll), cutA);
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
  // the floor's rules do not fade out with the rest of the far hall: they run on, thinning, and meet at the vanishing
  // point, so the far end resolves to a clean point instead of a haze
  float ra = cov * (chainRail ? alpha : max(alpha, 0.6)) * chain * (1.0 - 0.8 * clrR) * (chainRail ? 0.85 : 0.8 - 0.5 * vWall) * mix(0.35, 1.0, near);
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
    float chainClr = max(max(0.75 * navM, unprinted), clr * uCone);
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
    if (uLaneSheet > 0.5) col = mix(col, uPaper, chainSheet ? 0.95 * max(0.75 * navM, clr * uCone) : 0.85 * max(clr, 0.75 * navM));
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
      // the mark of the tool it came from (billing: Nectar), top left, in its own colours as on every copy of this sheet
      vec2 sp = (uv - vec2(0.22, 0.83)) * vec2(0.46, 0.58) / 0.06;
      vec4 sm = markTex(0.0, sp, dFdx(sp), dFdy(sp));
      col = mix(col, sm.rgb / max(sm.a, 1e-3), sm.a * uVermInk);
      col = mix(col, uVerm, tab * uVermInk);
    }
    pc_fragColor = vec4(col, 1.0);
    return;
  }
  // the ring's rule never crosses the vault or the copy: there the cleared lamps carry it
  col = mix(col, uInk, 0.85 * ringRule * alpha * (1.0 - clrAll));
  // behind the copy the plate gives way to clean paper, so no desk edge crosses the words
  col = mix(col, uPaper, 0.82 * clr);
  pc_fragColor = vec4(col, 1.0);
`;
