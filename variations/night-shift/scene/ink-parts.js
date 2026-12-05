// Parts of the world's fragment shader (inkfrag.js), kept here so each file stays readable. faceFns are functions
// declared before main(); drumShade and sheetShade are pieces of main() itself and use its locals.

export const faceFns = /* glsl */ `
// per-face engraving tone for desks and lamps (local desk frame: y up, z toward the aisle you look down)
// bright tops, near-solid fronts, dark sides and lamps with bright caps
// a banknote plate: bright paper tops with a few fine lines, dark indigo fronts, mid sides.
// Your desk is drawn heavier: a ruled mid-tone top the waiting sheet stands out on, and a near-solid front.
float faceTone(vec3 N, float lam, bool own){
  if (vKind == 3){
    // a lamp: a dark foot and stem, a shade with a bright crown and a lit mouth under it
    if (vLocal.y < 0.92) return 0.12 + 0.1 * lam;
    if (N.y > 0.5) return 0.95;
    if (N.y < -0.5) return 0.9;
    return (own ? 0.2 : 0.3) + 0.12 * lam;
  }
  if (N.y > 0.5) return own ? 0.66 : 0.62;
  if (N.y < -0.5) return 0.05;                                  // the deep shadow under the overhanging top
  bool front = abs(N.z) >= abs(N.x);
  // the body under the top sits in the shadow of the top slab: darkest just under it
  bool body = max(abs(vLocal.x) / 0.74, abs(vLocal.z) / 0.46) < 1.01 && vLocal.y < 0.641;
  float t = front ? (own ? (body ? 0.0 : 0.06) : 0.15) : (own ? 0.2 : 0.3);
  t += 0.1 * lam;                                              // the lit side of each pair reads a step lighter
  if (body) t -= 0.12 + 0.18 * smoothstep(0.5, 0.63, vLocal.y);
  // inside the knee hole (the modesty panel's face and the inner sides of pedestal and leg) the light hardly reaches
  bool knee = body && vLocal.x > -0.27 && vLocal.x < 0.67 && (vLocal.z < -0.36 || abs(N.x) > 0.5);
  if (knee) t -= 0.1;
  return t - 0.04 * (1.0 - clamp(vLocal.y / 0.78, 0.0, 1.0)); // darker toward the floor
}

// your desk, drawn as an object rather than a block: a writing pad framed by a double rule under the sheet,
// and a lit lip along the top's front edge, cut into the dark front as a paper rule
float ruleAt(float e, float wpx){
  float d = abs(e) / max(fwidth(e), 1e-6);
  return 1.0 - smoothstep(0.5 * wpx - 0.5, 0.5 * wpx + 0.6, d);
}
// every desk's drawer pedestal: two seams ruled across its front (three drawers), each drawer with a short pull
float drawerInk(vec3 N){
  if (N.z < 0.5 || vLocal.x > -0.255 || vLocal.y > 0.635 || vLocal.z < 0.4) return 0.0;
  float px = uRailPx / 1.25;
  float seam = max(ruleAt(vLocal.y - 0.22, 1.1 * px), ruleAt(vLocal.y - 0.43, 1.1 * px));
  float py = vLocal.y < 0.22 ? 0.16 : vLocal.y < 0.43 ? 0.37 : 0.57;
  float pull = (1.0 - smoothstep(0.07, 0.08, abs(vLocal.x + 0.5))) * ruleAt(vLocal.y - py, 2.2 * px);
  return max(seam, pull);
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

`;

// the drum surface: desk shadows, the floor's tile grid, the district rules and the ?tool= column
export const drumShade = /* glsl */ `
    // drum surface: desk shadows and a tile grid on the floor
    float z = vLocal.z;
    float s = vLocal.x - twistAt(z);
    float col = floor(s / uSpS + 0.5);
    float x = s - col * uSpS;
    float row = floor((uZ0 - z) / uSpZ + 0.5);
    float dzr = z - (uZ0 - row * uSpZ);
    float inRow = step(-0.5, row) * step(row, uRows);
    // the shadow each desk casts round its own feet, on the floor and up the walls alike
    float ph0 = phiOf(colS(col));
    float dsc = deskScale(col, ph0);
    vec2 foot = (abs(col) < 0.5 && row < 0.5) ? vec2(uOwn) : DESK_FOOT * dsc;
    vec2 q = abs(vec2(x, dzr)) - vec2(0.97, 0.66) * foot;
    float under = (1.0 - smoothstep(-0.05, 0.25 * max(dsc, 1.0), max(q.x, q.y))) * inRow * step(0.5, dsc) * (1.0 - bandCol(ph0));
    if (dsc > 1.05) under *= wallNearK(vWorld, vec3(-sin(phiOf(vLocal.x)), cos(phiOf(vLocal.x)), 0.0));   // wall desks left out in the hero
    t = 0.7 - 0.34 * under;
    t = mix(t, 0.9 + 0.08 * under, nN);   // at night the floor is dark between the lit desks
    // the hero's open sky: the drum's upper walls and vault are left bare
    float skyK = smoothstep(uSkyPh - 0.12, uSkyPh + 0.05, abs(phiOf(s)));
    t = mix(t, 1.0, skyK); under *= 1.0 - skyK;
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
    rule = max(tcov.x, tcov.y) * mix(0.5, 0.3, nN) * flat0 * (1.0 - under);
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
      // stands (the bare band where the floor turns into the wall, and the wall columns between the tiers)
      float fph = phiOf(colS(uFocus.x));
      float bare = max(bandCol(fph), 1.0 - step(0.5, deskScale(uFocus.x, fph)));
      fMark = vec4(m.rgb / max(m.a, 1e-3), m.a * smoothstep(9.0, 22.0, ext) * inCol * bare);
      fWash = inCol;
      fStr = mix(1.0, 0.45, 1.0 - step(0.3, abs(fph)));   // a floor column's desks read already: the plate only underlines it
    }
`;

// a sheet (lane sheets and the waiting sheet on your desk): its edge, its fade into the field, the vermilion tab
export const sheetShade = /* glsl */ `
  if (vKind == 2){
    vec2 uv = vUv;
    vec2 fw = max(fwidth(uv), vec2(1e-5));
    vec2 e = min(uv, 1.0 - uv) / fw;
    float ext = min(1.0 / fw.x, 1.0 / fw.y);            // the sheet's smaller on-screen extent, px
    // the chains overhead (the only sheets up the walls) are bold inked cards: the vault never clears them
    bool chainSheet = uLaneSheet > 0.5 && vWall > 0.5;
    // on the landing (uCone) the chains also give way to the copy, so none crosses the headline
    float chainClr = max(max(0.75 * navM, unprinted), clr * max(uCone, 0.85));   // and behind the copy, so no chain crosses a line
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
    // at night a lane sheet is lit paper: it goes dark with the lamps round it (the lights switch)
    if (uLaneSheet > 0.5 && nN > 0.0) col = mix(col, uPaper, nN * (1.0 - lampsOnAt(length(vec2(wrapS(vDrum.y), vDrum.x - uZ0)))) * 0.85);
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
      // the mark of the tool it came from (billing: Nectar), top left
      vec2 sp = (uv - vec2(0.22, 0.83)) * vec2(0.46, 0.58) / 0.06;
      col = mix(col, uInk, 0.9 * markInk(0.0, sp, dFdx(sp), dFdy(sp)) * uVermInk);
      col = mix(col, uVerm, tab * uVermInk);
    }
    pc_fragColor = vec4(col, 1.0);
    return;
  }
`;
