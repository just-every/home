// The large scales' fragment stage: the same engraving as the hall (navy ink rules on warm paper, tone as line
// weight, octave thinning so the rules hold an even pitch on screen at any distance) for the tubes, the band and
// the giant desk. Each lane of tubes is washed in its tool's own pastel; runs of colour travel the lanes; Nectar's
// lane lights as it gives up the one sheet (uSend); approved, colour floods round the whole ring from its foot (uFlood).
import { common } from './glsl-common.js';
import { contours } from './contours.js';
import { markGlsl } from './mark-glsl.js';

export const macroFrag = /* glsl */ `
${common}
${contours}
${markGlsl}
uniform vec3 uPaper, uSheetPaper, uInk, uInkDeep, uVerm;
uniform float uPitch, uRailPx, uNavBand, uClearAmt, uClearLift;
uniform vec4 uClearRect;
uniform float uFog;        // metres: the far scene fades into paper (scales with the camera)
uniform float uTintAmt;    // how much of each lane's pastel is printed
uniform vec2 uFlood;       // approved, the sheet nearly back in its lane: (time the colour starts from the foot, on)
uniform vec2 uSeal;        // approved: the seal pressed onto the sheet (start time, on)
uniform vec2 uSend;        // Nectar's lane giving up the sheet: (how lit, 0..1; its run's distance from the ring's foot, m)
uniform float uPrint;      // how far the sheet has printed white, its mark, tab and lines on it, out of the lane's colour (0..1)
uniform float uLanes, uLaneP, uLaneK, uSegLen, uTubeL, uTubePerim;
uniform vec4 uPad;         // the giant desk's writing pad (x0, z0, x1, z1), desk metres
uniform vec3 uMug;         // the mug's ring on its top (x, z, radius), desk metres
uniform float uThick;      // the band's paper thickness
in vec3 vW; in vec3 vN; in vec3 vL; in vec3 vF; in vec2 vUv;
flat in float vLane; flat in float vSeg; flat in float vKind;

// parallel rules along a phase (one rule per unit at the finest octave), thinned by octaves to hold uPitch px
float hatch(float phase, float tone, float pitch){
  vec2 g = abs(vec2(dFdx(phase), dFdy(phase)));
  float rate = length(g), foot = g.x + g.y;
  float mean = contourWeight(tone);
  float level = log2(max(1.0, rate * pitch));
  float oct = floor(level), thin = smoothstep(0.0, 1.0, level - oct);
  float sc = exp2(-oct - 1.0), u = phase * sc, w = max(0.002, 1.8 * foot * sc);
  return contourStripe(u, mean * (0.5 + 0.5 * thin), w) + contourStripe(u + 0.5, mean * (0.5 - 0.5 * thin), w);
}
float ruleAt(float e, float wpx){
  float d = abs(e) / max(fwidth(e), 1e-6);
  return 1.0 - smoothstep(0.5 * wpx - 0.5, 0.5 * wpx + 0.6, d);
}
float clearMask(vec2 p, vec4 r, float feather){
  vec2 c = 0.5 * (r.xy + r.zw);
  vec2 hs = 0.5 * (r.zw - r.xy) * 1.22 + 12.0;
  float e = length((p - c) / hs);
  return 1.0 - smoothstep(1.0, 1.0 + feather / min(hs.x, hs.y), e);
}
// a silhouette rule about a pixel and a half wide, wherever the surface turns away from the eye
float silAt(vec3 N, vec3 V){ float ndv = abs(dot(N, V)); return 1.0 - smoothstep(0.0, 1.6 * fwidth(ndv) + 0.012, ndv); }
// the ring's shadow on the desk: does the ray from p toward the light pass through the band? x: how much; y, z: where
// it passes the band (across the lanes, and the arc), so once approved the shadow can carry the lanes' colours
vec3 ringShadow(vec3 p){
  vec3 L = normalize(vec3(-0.35, 0.85, 0.45));
  float yc = uGround + uRingR, r = uRingR + 0.5 * uThick, H = 0.5 * uLanes * uLaneP + 300.0;
  vec2 o = vec2(p.y - yc, p.z), d = vec2(L.y, L.z);
  float a = dot(d, d), b = 2.0 * dot(o, d), c = dot(o, o) - r * r, disc = b * b - 4.0 * a * c;
  float e = max(fwidth(p.x), 1.0) * 1.5;
  if (disc < 0.0) return vec3(0.0);
  float q = sqrt(disc), s0 = (-b - q) / (2.0 * a), s1 = (-b + q) / (2.0 * a);
  vec3 h0 = p + s0 * L, h1 = p + s1 * L;
  float c0 = s0 > 0.0 ? 1.0 - smoothstep(H - e, H + e, abs(h0.x)) : 0.0;
  float c1 = s1 > 0.0 ? 1.0 - smoothstep(H - e, H + e, abs(h1.x)) : 0.0;
  vec3 h = c0 > 0.0 ? h0 : h1;
  return vec3(max(c0, c1), h.x, atan(h.z, yc - h.y) * uRingR);
}
float segD(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
float laneMark(float lane){ return mod(lane - uLaneK + 2.0 * uLanes, uLanes); }
// Nectar's lane (at x = 0) as it gives up the sheet: lit along its length, brightest where its run has reached, the run
// travelling round the ring to the foot, where the sheet lifts out. A lane is a pixel or two wide when the whole ring is
// in view, so the light spreads a little either side of it, as a lit line on paper seems to.
// arc length from the ring's foot, either way round (0 at the foot, PI * R at the top)
float fromFoot(float arc){ return abs(mod(arc + PI * uRingR, TAU * uRingR) - PI * uRingR); }
float sendGlow(float x, float arc){
  if (uSend.x <= 0.0) return 0.0;
  float r = (fromFoot(arc) - uSend.y) / 1800.0;
  float across = max(step(abs(x), 0.5 * uLaneP), 0.95 * exp(-pow(x / 380.0, 2.0)));
  return uSend.x * across * (0.45 + 0.9 * exp(-r * r));
}
// a colour pushed away from its grey by k
vec3 saturate3(vec3 c, float k){ return clamp(mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, k), 0.0, 1.0); }
// Nectar's own colour, lit: its lane as it gives up the sheet, and the sheet as it opens out of the lane
vec3 nectarHot(){ return saturate3(uWash[0].rgb, 4.2) * 0.93; }
// approved: colour runs round the ring from its foot up both sides to the top, a crest at its front, and keeps running
// round in waves. x: how coloured; y: the crests
vec2 floodAt(float arc){
  if (uFlood.y <= 0.0) return vec2(0.0);
  float a = fromFoot(arc) / (PI * uRingR);
  float e = uTime - uFlood.x - 0.9 * a;
  float wave = pow(0.5 + 0.5 * sin(TAU * (a - 0.45 * (uTime - uFlood.x))), 3.0);
  float on = smoothstep(0.0, 0.25, e);
  return vec2(on, max(exp(-pow(e / 0.25, 2.0)), on * wave));
}
vec3 laneWash(float lane){
  vec4 w = uWash[int(laneMark(lane))];
  return w.w > 0.5 ? w.rgb : mix(vec3(1.0), DINK[int(mod(lane, 9.0))], 0.42);
}
// work travelling the lanes: a bright run every few kilometres, each lane at its own pace and direction
float laneRun(float lane, float arc){
  float per = 5200.0, dir = mod(lane, 2.0) < 0.5 ? 1.0 : -1.0;
  float x = mod(arc + dir * uTime * 650.0 * (0.7 + 0.6 * hash12(vec2(lane, 1.3))) + hash12(vec2(lane, 9.1)) * per, per);
  float d = (x - 0.5 * per) / 420.0;
  return exp(-d * d);
}

void main(){
  vec3 N = normalize(vN);
  bool inside = !gl_FrontFacing;
  if (inside) N = -N;
  vec3 V = normalize(cameraPosition - vW);
  float dist = length(cameraPosition - vW);
  float lam = max(dot(N, normalize(vec3(-0.35, 0.85, 0.45))), 0.0);
  float t = 0.6, phase = 0.0, rule = 0.0, sil = 0.0, tint = 0.0, glow = 0.0;
  vec3 rs = vec3(0.0);   // the ring's shadow on the desk (ringShadow)
  vec3 paper = uPaper, wash = vec3(1.0);
  vec4 mk = vec4(0.0);
  float k = vKind;
  vec2 fl = floodAt(vF.z);
  float flood = fl.x;

  if (k < 1.5){
    // a tube: its shell ruled along its length, its lane's pastel, its tool's mark on the roof
    wash = laneWash(vLane);
    float run = laneRun(vLane, vF.z);
    glow = sendGlow(vF.x, vF.z);
    tint = clamp(uTintAmt * (0.55 + 0.6 * run) + flood + glow, 0.0, 1.0);
    phase = vUv.x * uTubePerim / 0.06;
    if (k > 0.5){
      t = 0.16;                                          // the end rims: the paper's cut edge
      phase = vL.y / 0.05;
    } else if (inside){
      t = 0.06 + 0.2 * smoothstep(-40.0, -400.0, vL.z) * smoothstep(-uTubeL + 40.0, -uTubeL + 400.0, vL.z);
      tint *= 0.3;
    } else {
      bool top = vL.y > 12.5;
      t = top ? 0.84 : 0.3 + 0.48 * lam;
      sil = silAt(N, V);
      float e = min(-vL.z, uTubeL + vL.z);
      rule = ruleAt(e, 1.4 * uRailPx);
      if (top){
        float mz = mod(-vL.z, 300.0) - 150.0;
        vec2 mp = vec2(vL.x, mz) / 10.5;
        vec2 gx = dFdx(mp), gy = dFdy(mp);
        float px = 2.0 / max(abs(gx.x) + abs(gy.x), 1e-6);
        mk = markTex(laneMark(vLane), mp, gx, gy);
        mk.a *= smoothstep(7.0, 16.0, px);
      }
    }
  } else if (k < 10.5){
    // the ground between the tubes: light paper ruled along the lanes, the streets drawn between them
    float lane = floor((vF.x + 0.5 * uLaneP) / uLaneP) + uLaneK;
    wash = laneWash(lane);
    glow = sendGlow(vF.x, vF.z);
    tint = (0.35 * uTintAmt + 0.6 * flood + glow) * step(abs(vF.x), 0.5 * uLanes * uLaneP);
    t = 0.8;
    phase = vF.x / 0.08;
    float sx = mod(vF.x + 0.5 * uLaneP, uLaneP) - 0.5 * uLaneP;
    rule = 0.6 * ruleAt(abs(sx) - 0.5 * uLaneP + 0.01, uRailPx) * step(abs(vF.x), 0.5 * uLanes * uLaneP + 1.0);
    rule = max(rule, ruleAt(abs(vF.x) - (0.5 * uLanes * uLaneP + 60.0), 1.6 * uRailPx));
  } else if (k < 11.5){
    // the band's outside: the back of the paper strip, printed with its lanes' colours as a paper model is, so the
    // ring reads as the whole company from any side; the lanes are ruled apart once each is wide enough to show
    float lane = floor((vL.x + 0.5 * uLaneP) / uLaneP) + uLaneK;
    float inL = step(abs(vL.x), 0.5 * uLanes * uLaneP);
    wash = laneWash(lane);
    glow = sendGlow(vL.x, vF.z);
    tint = clamp(0.8 + flood + glow, 0.0, 1.0) * inL;
    t = 0.88 + 0.1 * lam;
    phase = -vL.z / (uSegLen / 8192.0);
    sil = silAt(N, V);
    float lanePx = uLaneP / max(fwidth(vL.x), 1e-3);
    float sx = mod(vL.x + 0.5 * uLaneP, uLaneP) - 0.5 * uLaneP;
    rule = 0.55 * ruleAt(abs(sx) - 0.5 * uLaneP + 0.01, uRailPx) * inL * smoothstep(7.0, 16.0, lanePx);
  } else if (k < 12.5){
    t = 0.22 + 0.2 * lam;                              // the band's cut edges
    phase = vL.y / 0.06;
    sil = silAt(N, V);
  } else if (k < 20.5){
    // the giant desk: your desk's slab and body, its top ruled across, its front near solid, its writing pad
    vec3 n = normalize(vF);
    if (n.y > 0.5){
      t = 0.74;
      phase = vL.x / 30.0;
      float e = max(abs(vL.x - 0.5 * (uPad.x + uPad.z)) - 0.5 * (uPad.z - uPad.x), abs(vL.z - 0.5 * (uPad.y + uPad.w)) - 0.5 * (uPad.w - uPad.y));
      if (e < 0.0) t -= 0.1;
      rs = ringShadow(vW);
      t -= 0.52 * rs.x;
      rule = max(ruleAt(e, 1.6 * uRailPx), ruleAt(e + 500.0, 1.1 * uRailPx));
      // the old mug ring left of the sheet, where it is on the desk you started on
      float mr = length(vL.xz - uMug.xy) - uMug.z;
      rule = max(rule, 0.75 * max(ruleAt(mr, 1.2 * uRailPx), ruleAt(mr + 0.16 * uMug.z, 0.8 * uRailPx)));
    } else if (n.y < -0.5){ t = 0.04; phase = vL.x / 30.0; }
    else if (abs(n.z) > 0.5){ t = n.z > 0.0 ? 0.1 : 0.3; phase = vL.y / 30.0; }
    else { t = 0.26 + 0.1 * lam; phase = vL.y / 30.0; }
    vec2 fw = max(fwidth(vUv), vec2(1e-7));
    vec2 ed = min(vUv, 1.0 - vUv) / fw;
    rule = max(rule, 1.0 - smoothstep(0.35, 1.25, min(ed.x, ed.y)));
  } else {
    // the one sheet: its quad runs past the far edge so the vermilion tab stands proud of it, five ragged lines,
    // Nectar's mark top left. It opens out of Nectar's lit lane in the lane's colour and prints white as it comes, so it
    // is paper white with its tab on by the time it leaves the ring's mouth.
    paper = mix(nectarHot(), uSheetPaper, smoothstep(0.0, 0.7, uPrint));
    t = 0.97; phase = vL.x / 30.0;
    vec2 uv = vUv, fw = max(fwidth(uv), vec2(1e-7));
    vec2 tq = (uv - vec2(0.73, 0.74)) / vec2(0.14, 0.34);
    bool inTab = all(greaterThanEqual(tq, vec2(0.0))) && all(lessThanEqual(tq, vec2(1.0)));
    float st = uSeal.y * smoothstep(0.0, 0.16, uTime - uSeal.x);
    if (uv.y > 1.0 && (!inTab || st > 0.5)) discard;
    vec2 ed = vec2(min(uv.x, 1.0 - uv.x), min(uv.y, abs(1.0 - uv.y))) / fw;
    rule = 1.0 - smoothstep(0.6, 1.7, min(ed.x, ed.y));
    float rows = (0.66 - uv.y) / 0.09, ri = floor(rows + 0.5);
    float rEnd = 0.84 - 0.22 * fract(ri * 0.618 + 0.3);
    float text = (1.0 - smoothstep(0.5, 1.3, abs(rows - ri) * 0.09 / fw.y)) * step(0.0, ri) * step(ri, 4.0) * step(0.15, uv.x) * step(uv.x, rEnd) * uPrint;
    rule = max(rule, 0.75 * text);
    vec2 mp = (uv - vec2(0.22, 0.83)) * vec2(0.46, 0.58) / 0.06;
    mk = markTex(0.0, mp, dFdx(mp), dFdy(mp));
    mk.a *= smoothstep(0.3, 0.8, uPrint);
    vec2 td = min(tq, 1.0 - tq) / max(fwidth(tq), vec2(1e-5));
    float tab = clamp(min(td.x, td.y) + 0.5, 0.0, 1.0) * (1.0 - st) * smoothstep(0.2, 0.5, uPrint) * (inTab || uv.y <= 1.0 ? 1.0 : 0.0);
    mk = mix(mk, vec4(uVerm, 1.0), tab);
    // approved: a navy seal with a tick is pressed onto the page (it lands a little large and settles)
    if (st > 0.0){
      vec2 q = (uv - vec2(0.7, 0.62)) * vec2(0.38 / 0.48, 1.0) / mix(1.4, 1.0, st);
      float r = length(q), px = max(fwidth(r), 1e-5);
      float d = min(abs(r - 0.15) - 0.014, min(segD(q, vec2(-0.07, 0.0), vec2(-0.018, -0.052)), segD(q, vec2(-0.018, -0.052), vec2(0.08, 0.06))) - 0.02);
      float a = (1.0 - smoothstep(-px, px, d)) * st;
      rule *= 1.0 - st * (1.0 - smoothstep(0.15, 0.17, r));
      mk = mix(mk, vec4(uInkDeep, 1.0), a);
    }
  }

  // the copy and the nav keep bare paper behind them, as the hall does
  float clr = uClearAmt * clearMask(gl_FragCoord.xy, uClearRect, 120.0 * uRailPx / 1.25);
  float yTop = uRes.y - gl_FragCoord.y;
  float navM = 1.0 - smoothstep(uNavBand - 20.0, uNavBand + 160.0, yTop);
  float lift = uClearLift * clr + 0.25 * navM;
  t = clamp(t + lift, 0.0, 1.0);

  paper = mix(paper, paper * mix(vec3(1.0), wash * 1.08, 0.85), tint);
  float ink = hatch(phase, t, uPitch);
  ink = max(ink, rule * (1.0 - 0.8 * clr));
  ink = max(ink, 0.9 * sil * (1.0 - clr));
  // the city seen from far off: once a tube is a few pixels across its rules would only grey it; the lanes' colours
  // carry it instead, as a printed map carries its districts
  if (k < 11.5){
    float tiny = smoothstep(3.0, 14.0, length(fwidth(vW)));
    float lit = max(flood, glow);
    vec3 vivid = clamp(mix(vec3(dot(wash, vec3(0.3, 0.59, 0.11))), wash, 1.8 + 2.2 * lit) * (0.98 - 0.12 * lit), 0.0, 1.0);
    if (k < 10.5){
      ink *= 1.0 - 0.7 * tiny;
      paper = mix(paper, vivid, tiny * (k < 1.5 ? 0.95 : 0.75) * step(abs(vF.x), 0.5 * uLanes * uLaneP + (k < 1.5 ? 1e5 : 0.0)));
    } else {
      ink *= 1.0 - 0.6 * tiny;
      paper = mix(paper, vivid, (0.6 + 0.35 * tiny) * tint);
    }
    // the band's two edges: a firm ink rule, so the ring stands as a drawn object at every distance
    if (k > 9.5){
      float ePx = (0.5 * uLanes * uLaneP + 300.0 - abs(vL.x)) / max(fwidth(vL.x), 1e-3);
      ink = max(ink, 1.0 - smoothstep(0.9 * uRailPx, 0.9 * uRailPx + 1.0, ePx));
    }
  }
  vec3 inkCol = mix(uInk, uInkDeep, smoothstep(0.14, 0.03, t));
  inkCol = mix(inkCol, wash * 0.45, 0.35 * tint);
  float fog = exp(-pow(dist / uFog, 1.5));
  vec3 col = mix(paper, inkCol, clamp(ink, 0.0, 1.0));
  col = mix(col, mk.rgb / max(mk.a, 1e-3), mk.a * (1.0 - clr));
  // Nectar's lane giving up the sheet: printed in its own colour at full strength, so it reads round the whole ring
  if (glow > 0.0) col = mix(col, nectarHot(), clamp(glow, 0.0, 1.0) * 0.92 * (1.0 - clr));
  // approved: every lane in its own colour at full strength, the crests deeper still, running round
  if (k < 11.5 && fl.x + fl.y > 0.0){
    float inL = step(abs(k < 10.5 ? vF.x : vL.x), 0.5 * uLanes * uLaneP + (k < 1.5 ? 1e5 : 0.0));
    vec3 full = mix(saturate3(wash, 2.2), saturate3(wash, 4.6), fl.y);
    col = mix(col, full, clamp(0.75 * fl.x + 0.25 * fl.y, 0.0, 1.0) * inL * (1.0 - clr));
  }
  // approved: the light through the ring takes its lanes' colours, so its shadow on the desk fills with them as the
  // colour runs round
  if (rs.x > 0.0 && uFlood.y > 0.0){
    float lane = floor((rs.y + 0.5 * uLaneP) / uLaneP) + uLaneK;
    float on = rs.x * floodAt(rs.z).x * step(abs(rs.y), 0.5 * uLanes * uLaneP);
    col = mix(col, mix(saturate3(laneWash(lane), 3.0) * 0.85, col, 0.3), on * (1.0 - clr));
  }
  col = mix(uPaper, col, fog);
  pc_fragColor = vec4(col, 1.0);
}
`;
