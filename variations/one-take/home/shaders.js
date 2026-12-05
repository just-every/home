// Vertex side of the ledger-engraving world: desks placed on the drum from grid ids,
// the drum surface, sheets advected along lanes, the ink rails under the lanes, and your desk's objects.
// The one fragment shader lives in inkfrag.js.
import { common } from './glsl-common.js';
import { colourGlsl } from './colour-glsl.js';

const varyings = /* glsl */ `
out vec2 vLogoFlash;
out vec3 vNormalL;
out vec3 vLocal;
out vec3 vWorld;
out float vPool;
out vec2 vUv;
out float vWall;
out float vPxM;     // device px per metre at this vertex
out vec2 vDrum;     // unrolled drum coordinate (axial z, arc s), continuous across desks and floor
flat out int vKind; // 0 desk / tray, 1 drum, 2 sheet, 3 lamp, 4 rail
flat out float vCol;   // desk column (lane above it)
flat out float vShelf; // 1 on wall shelves
flat out float vMark;  // the seed tool's mark this desk carries (atlas index)
flat out vec3 vMarkW;  // flat-mark mode: weight of the top, the z face and the x face (one face, cross-faded)
flat out vec2 vMarkS;  // which z face and which x face look at the camera (+-1)
flat out vec3 vScale;  // metres per local desk unit (x, y, z)
flat out float vFlip;  // -1 where the desk's local up points down the world (shelves overhead): marks turn over
float pxPerMetre(vec4 clip){ return 0.5 * uRes.y * projectionMatrix[1][1] / max(clip.w, 1e-3); }
`;

// where desk (col, row) stands: its frame on the drum, its footprint and scale, and how far a shelf is pushed
// clear of the wall. Shared by the desks and by the standing logos that replace their lamps.
const deskFrame = /* glsl */ `
struct Desk { vec3 C; vec3 N; vec3 T; vec3 U; float k; float sc; float d; vec2 foot; bool own; float wall; float s0; float zc; float ph0; };
Desk deskFrame(float col, float row){
  Desk F;
  F.zc = uZ0 - row * uSpZ;
  F.s0 = colS(col);
  float sT = F.s0 + twistAt(F.zc);
  F.ph0 = phiOf(F.s0);
  float th = phiOf(sT);
  F.wall = wallOf(th);
  F.C = drumAt(sT, 0.0, F.zc);
  F.N = vec3(-sin(th), cos(th), 0.0);              // the drum's inward normal here
  // on the floor a desk stands in the drum's own frame; up the walls it turns into a shelf that juts
  // level from the wall with its lamp hanging below, like the stacks of a reading room
  F.k = shelfCol(F.ph0);
  float al = mix(th, PI * sign(th), F.k);
  F.T = vec3(cos(al), sin(al), 0.0);
  F.U = vec3(-sin(al), cos(al), 0.0);
  // your desk is the big one; every other desk is smaller; wall shelves have their own proportions
  F.own = col < 0.5 && abs(row) < 0.5;
  F.foot = F.own ? vec2(uOwn) : mix(DESK_FOOT, SHELF_FOOT, F.k);
  // shelves are drawn large, as an engraver draws the stacks of a reading room: every other column of the
  // wall carries a tier of them, so bare paper shows between the tiers
  F.sc = mix(1.0, 2.0 * step(mod(col, 2.0), 0.5), F.k);
  // push the turned shelf clear of the wall (zero in the drum frame)
  float tn = dot(F.T, F.N), un = dot(F.U, F.N);
  float yLo = SHELF_LO * F.k * F.sc, yHi = (uDeskTop + 0.3 * SHELF_LAMP.y) * F.sc;
  F.d = 0.95 * F.foot.x * F.sc * abs(tn) + max(-un * yHi, -un * yLo) + un * yLo;
  return F;
}
vec3 deskPoint(Desk F, vec3 p){ return F.C + F.N * F.d + F.T * p.x + F.U * p.y + vec3(0.0, 0.0, p.z); }
`;

export const deskVert = /* glsl */ `
${common}
${varyings}
${deskFrame}
${colourGlsl}
uniform float uRowBase;
void main(){
  float id = float(gl_InstanceID) + uRowBase * uCols;
  float row = floor((id + 0.5) / uCols);      // exact integer grid ids (a float mod can land on 54.9999)
  float col = id - row * uCols;
  Desk F = deskFrame(col, row);
  bool own = F.own;
  float k = F.k;
  vec3 p = position;
  vec2 lampC = vec2(0.6, -0.32);
  bool lamp = length(position.xz - lampC) < 0.16 && position.y > 0.775;
  // your lamp stands at the right of your desk, level with the waiting sheet; a shelf hangs its lamp
  // under its centre, a tall tin can as D draws them
  vec2 lampAt = own ? vec2(0.71, -0.07) * uOwn : mix(lampC * F.foot, vec2(0.0, -0.05), k);
  vec2 ls = own ? vec2(uOwn) : mix(LAMP_SCALE, SHELF_LAMP, k);
  p.xz = lamp ? lampAt + (position.xz - lampC) * ls.x : p.xz * F.foot;
  if (lamp && !own) p.y = uDeskTop + (p.y - uDeskTop) * ls.y;
  float ys = own ? uOwn : mix(DESK_H, 1.0, k);
  p.y *= ys;
  // what stands on the top (props.js), and the parts under it (pedestal, leg, modesty panel: every vertex below the
  // slab's underside, or on it inside the slab's own corners)
  bool cab = position.y < -0.05;   // the shelf cabinet (world.js builds it below the floor)
  bool prop = !lamp && position.y > uDeskTop + 0.001;
  bool under = !lamp && !prop && !cab && (position.y < uDeskTop - 0.141
    || (position.y < uDeskTop - 0.139 && (abs(position.x) < 0.94 || abs(position.z) < 0.64)));
  // a shelf: the top slab turns into a thin board against the wall (its lower face drops to SHELF_LO, its upper face
  // to SHELF_LO + SHELF_BOARD_T), an inset cabinet fills the depth from the board to the desk top, where its mark
  // hangs, and the parts under a desk's top fold into a point inside it (their faces become zero-area). On a floor
  // desk the cabinet is the part that folds away.
  if (!lamp && !cab && position.y < uDeskTop - 0.001) p.y = mix(p.y, SHELF_LO, k);
  if (!lamp && !prop && !cab && !under && position.y > uDeskTop - 0.001) p.y = mix(p.y, SHELF_LO + SHELF_BOARD_T, k);
  if (cab) p = k > 0.5 ? vec3(p.x, mix(SHELF_LO + SHELF_BOARD_T, uDeskTop, (position.y + 0.5) / 0.4), p.z) : vec3(0.0, (uDeskTop - 0.07) * ys, 0.0);
  if (under && k > 0.5) p = vec3(0.0, 0.5 * (SHELF_LO + uDeskTop), 0.0);
  p *= F.sc;
  vec3 wp = deskPoint(F, p);
  // a decision travels through the world: each desk lifts as the wave passes and settles back
  if (!own) wp += F.N * (0.45 * waveAt(col, row));
  vec4 clip = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  vNormalL = normal;
  vLocal = position;
  vWorld = wp;
  vPool = poolAmp(col, row);
  vUv = uv;
  vWall = F.wall;
  vPxM = pxPerMetre(clip);
  vDrum = vec2(F.zc + p.z, F.s0 + p.x);
  vCol = col;
  vShelf = k;
  vMark = markFor(col, row);
  vKind = lamp ? 3 : 0;
  // how much of its true colours the desk's mark shows, and how much of its mark's pastel the desk takes (colour-glsl.js)
  vLogoFlash = own ? vec2(0.0) : markColour(col, row, distance(F.C, cameraPosition));
  // flat marks print on one face only: the top, the z face or the x face, whichever looks most squarely at
  // the camera from this desk, cross-faded over a few degrees so the choice never pops as the camera moves
  vec3 vc = normalize(cameraPosition - deskPoint(F, vec3(0.0, 0.5 * F.sc, 0.0)));
  vec3 lv = vec3(dot(vc, F.T), dot(vc, F.U), vc.z);
  vec3 sc3 = vec3(lv.y, abs(lv.z), abs(lv.x));
  vMarkW = vec3(smoothstep(-0.06, 0.06, sc3.x - max(sc3.y, sc3.z)), smoothstep(-0.06, 0.06, sc3.y - max(sc3.x, sc3.z)),
                smoothstep(-0.06, 0.06, sc3.z - max(sc3.x, sc3.y)));
  vMarkS = vec2(lv.z >= 0.0 ? 1.0 : -1.0, lv.x >= 0.0 ? 1.0 : -1.0);
  vScale = vec3(F.foot.x, ys, F.foot.y) * F.sc;
  vFlip = F.U.y < -0.2 ? -1.0 : 1.0;
  gl_Position = clip;
  // where the floor turns into the wall the surface is left bare; and your seat (the rows behind your desk) is clear
  if (bandCol(F.ph0) > 0.5 || (abs(col) < 0.5 && row < -0.5 && row > -3.5)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#ifdef DESK_LOGO
  // the standing logo takes the lamp's place on every other desk
  if (lamp) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#endif
  // your desk has no lamp: the sheet, its pad and the two buttons are the desk
  if (lamp && own) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  // the screen and the tray stand on floor desks only, and only while they are more than a few px across
  if (prop && (own || k > 0.5 || vPxM * 0.4 * F.sc < 5.0)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

// The standing logo: each desk's seed-tool mark cut out of a thin slab (front, back and three inner layers that
// read as its edge) on a short foot, where the lamp was. One instanced primitive for every desk; the
// atlas carries the silhouette. position: x in [-0.5, 0.5], y in [0, 1] (the foot below 0), z in [-0.5, 0.5].
export const logoVert = /* glsl */ `
${common}
${varyings}
${deskFrame}
${colourGlsl}
in float layer;    // 0 face, 1 inner layer (edge), 2 foot
uniform float uRowBase;
void main(){
  float id = float(gl_InstanceID) + uRowBase * uCols;
  float row = floor((id + 0.5) / uCols);
  float col = id - row * uCols;
  Desk F = deskFrame(col, row);
  float k = F.k;
  vec2 lampAt = mix(vec2(0.6, -0.32) * F.foot, vec2(0.0, -0.05), k);
  float yb = uDeskTop * mix(DESK_H, 1.0, k);
  float S = mix(0.36, 0.44, k), TH = 0.05;
  // a logo right beside the camera would fill the foreground: it sinks into its desk as the camera comes close
  S *= smoothstep(3.2, 6.0, distance(deskPoint(F, vec3(lampAt.x, yb, lampAt.y) * F.sc), cameraPosition));
  vec3 p = layer > 1.5
    ? vec3(lampAt.x + position.x * 0.16 * S, yb + 0.06 * (1.0 + position.y), lampAt.y + position.z * 0.05)
    : vec3(lampAt.x + position.x * S, yb + 0.06 + position.y * S, lampAt.y + position.z * TH);
  p *= F.sc;
  vec3 wp = deskPoint(F, p) + F.N * (0.45 * waveAt(col, row));
  vec4 clip = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  // how much of its true colours the mark shows (colour-glsl.js), and the ?tool= focused column's own colour
  vLogoFlash = vec2(markColour(col, row, distance(wp, cameraPosition)).x, uFocus.y * step(abs(col - uFocus.x), 0.5));
  vNormalL = vec3(0.0, 0.0, 1.0);
  vLocal = vec3(F.U.y < -0.2 ? -1.0 : 1.0, 0.0, 0.0);
  vWorld = wp;
  vPool = layer;
  vUv = vec2(position.x + 0.5, position.y);
  vWall = F.wall;
  vPxM = pxPerMetre(clip);
  vDrum = vec2(F.zc + p.z, F.s0 + p.x);
  vCol = col;
  vShelf = k;
  vMark = markFor(col, row);
  vKind = 5;
  gl_Position = clip;
  // none on your desk (the sheet is the desk), none in the bare band, none once under ~6 px (no sparkle)
  if (F.own || (abs(col) < 0.5 && row < -0.5 && row > -3.5) || bandCol(F.ph0) > 0.5 || F.sc < 0.5 || vPxM * S * F.sc < 6.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

export const drumVert = /* glsl */ `
${common}
${varyings}
void main(){
  // position.x = arc length s in [-uPer/2, uPer/2] (seam overhead), position.z = axial coordinate
  float s = position.x;
  float z = position.z;
  vec3 wp = drumAt(s, 0.0, z);
  vec4 clip = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  vNormalL = vec3(0.0, 1.0, 0.0);
  vLocal = vec3(s, 0.0, z);
  vWorld = wp;
  vPool = 0.0;
  vUv = vec2(0.5);
  vWall = wallOf(phiOf(s));
  vPxM = pxPerMetre(clip);
  vDrum = vec2(z, s);
  vCol = -1.0;
  vShelf = 0.0;
  vKind = 1;
  gl_Position = clip;
}
`;

// lanes: shared by the sheets and the ink rails under them
const laneCommon = /* glsl */ `
uniform float uPerLane;
uniform float uSegLen;

float hopAt(float lane, float seg, float grp){
  float zz0 = seg * uSegLen;
  float relLane = min(lane, uCols - lane);
  if (relLane < 1.5 && zz0 < 90.0) return 0.0;        // the lanes by your desk run calm
  float h = hash12(vec2(lane * 1.7 + 3.0, seg));
  if (h > 0.34 || grp < 0.5 || floorLane(lane) < 0.5) return 0.0;  // the chains overhead run straight
  float side = hash12(vec2(seg, lane + 11.0)) < 0.5 ? -1.0 : 1.0;
  float d0 = districtOf(lane);                           // stay inside the district, and on the floor
  if (districtOf(mod(lane + side, uCols)) != d0 || floorLane(lane + side) < 0.5) side = -side;
  if (districtOf(mod(lane + side, uCols)) != d0 || floorLane(lane + side) < 0.5) return 0.0;
  return side;
}
// lanes over the shelf columns run further in, clear of the shelves
float laneHAt(float col){ return uLaneH + 2.0 * shelfCol(phiOf(colS(col))); }
// the lane over your desk comes up onto it: height above the drum at axial z
// (level with the desk top by the desk's back edge, so no sheet dips into the desk; mirrored in paper-path.js)
float yourLaneH(float z){
  float k = smoothstep(uZ0 - 3.55, uZ0 - 0.65, z);
  return mix(uLaneH, uDeskTop * uOwn + 0.012, k * k * (3.0 - 2.0 * k));
}
vec3 lanePoint(float col, float z, float h){
  float sT = colS(col) + twistAt(z);
  float th = phiOf(sT);
  return drumAt(sT, h, z) + vec3(cos(th), sin(th), 0.0) * uLaneX;
}
`;

export const laneVert = /* glsl */ `
${common}
${varyings}
${laneCommon}
// Your lane by your desk (paper-path.js mirrors this). Its sheets are stiff cards: each lies flat on the ramp and on
// the card behind it where they overlap, so the queue climbs onto your desk as a neat shingled stack. desk.js drives
// how far the queue stands back (trays up), how far back the landing moves, and the axial z past which its sheets
// are not drawn (the waiting sheet stands in for one).
uniform float uYourBack;
uniform float uYourEnd;
uniform float uYourCut;     // shared (world.js): the desk shading reads it too
uniform float uYourHalfD;   // a lane sheet's half depth
float yourScale(float z){
  return mix(1.0, uOwn, smoothstep(uZ0 - 4.0, uZ0 - 1.0, z))
    * (1.0 - smoothstep(uZ0 - 0.6 - uYourEnd, uZ0 - 0.35 - uYourEnd, z)) * step(z, uYourCut);
}
// the card centred at lattice z: its height at its centre (world z = z - uYourBack) and its slope. Built up from four
// cards behind it, each resting on the ramp and 3 mm above the one behind, lifted until no part of it is under them.
vec2 yourCard(float z){
  vec2 card = vec2(0.0), bk = vec2(0.0);
  float bc = 0.0, bh = -1.0;
  for (int i = 4; i >= 0; i--){
    float zi = z - float(i) * uSp;
    float c = zi - uYourBack, hd = max(uYourHalfD * yourScale(zi), 1e-4);
    float f[9];
    for (int j = 0; j < 9; j++){
      float zs = c - hd + 2.0 * hd * float(j) / 8.0;
      f[j] = yourLaneH(zs);
      if (abs(zs - bc) <= bh) f[j] = max(f[j], bk.x + bk.y * (zs - bc) + 0.003);
    }
    float slope = (f[8] - f[0]) / (2.0 * hd), lift = 0.0;
    for (int j = 0; j < 9; j++) lift = max(lift, f[j] - (f[0] + slope * 2.0 * hd * float(j) / 8.0));
    // and over the near edge of the card behind (both are flat, so above it at both ends of the overlap is above it all)
    float ze = bc + bh;
    if (bh > 0.0 && ze > c - hd && ze < c + hd) lift = max(lift, bk.x + bk.y * bh + 0.003 - (f[0] + slope * (ze - c + hd)));
    card = vec2(0.5 * (f[0] + f[8]) + lift, slope);
    bc = c; bh = hd; bk = card;
  }
  return card;
}
void main(){
  float id = float(gl_InstanceID);
  float k = floor((id + 0.5) / uCols);
  float lane = id - k * uCols;
  float dir = mod(lane, 2.0) < 0.5 ? 1.0 : -1.0;
  bool yours = lane < 0.5;
  // the chains overhead run half again as fast as the floor lanes, so the vault visibly ticks
  float lt = yours ? uYourT : laneClock(lane, uLaneT) * (chainLane(lane) > 0.5 ? 1.5 : 1.0);
  float ph = yours ? 0.0 : hash12(vec2(lane, 5.0)) * uSp;
  float dist = mod(k * uSp + ph - dir * lt * uSpeed, uLaneLen);
  float z = uZStart - dist;
  float zz = -z;
  float grp = step(0.5, hash12(vec2(k, lane + 2.0)));
  float seg = floor(zz / uSegLen);
  float f = fract(zz / uSegLen);
  float o0 = hopAt(lane, seg - 1.0, grp);
  float o1 = hopAt(lane, seg, grp);
  float e = smoothstep(0.0, 0.28, f);
  float off = mix(o0, o1, e);
  float col = lane + off;
  float sT = colS(col) + twistAt(z);
  float th = phiOf(sT);
  // slope of the hop, to yaw the sheet along its path
  float dsdz = (o1 - o0) * uSpS * (6.0 * e * (1.0 - e)) / (0.28 * uSegLen);
  vec3 T = vec3(cos(th), sin(th), 0.0);
  vec3 U = vec3(-sin(th), cos(th), 0.0);
  vec3 p = position;          // plane in x/z
  float h = laneHAt(col);
  if (yours){
    // come up the ramp onto your desk as a stiff card in the queue, and land
    p *= yourScale(z);
    vec2 card = z > uZ0 - 9.0 && z < uZ0 + 1.0 ? yourCard(z) : vec2(uLaneH, 0.0);
    h = card.x + card.y * p.z;
    p.z -= uYourBack;
  } else {
    // only your lane carries sheets close to you; the other lanes show from mid distance on
    vec3 Cn = drumAt(sT, h, z);
    p *= smoothstep(6.0, 14.0, length(Cn - cameraPosition));
    // up the walls and overhead only the two chains show their sheets, drawn touching
    float wl = wallOf(th);
    p *= laneShown(lane);
    // the chains are drawn large (every other sheet), hanging square to the axis like cards on a string,
    // so they read from the floor as D's chains of touching sheets
    float ch = chainLane(lane);
    p *= mix(1.0, (lane == CHAIN_A ? 2.0 : 1.4) * step(mod(k, 2.0), 0.5), ch);
    if (ch > 0.5) p = vec3(p.x, -p.z, 0.0);
  }
  float yaw = atan(dsdz);
  p.xz = mat2(cos(yaw), -sin(yaw), sin(yaw), cos(yaw)) * p.xz;
  float flutter = 0.014 * sin(uTime * 2.3 + k * 1.7 + lane) * (uv.y - 0.5) + 0.025 * (uv.x - 0.5) * (uv.x - 0.5);
  if (yours) flutter *= 1.0 - smoothstep(uZ0 - 9.0, uZ0 - 7.0, z);   // the queue by your desk lies still
  vec3 C = drumAt(sT, 0.0, z);
  float bob = yours ? 0.0 : 0.3 * waveAt(lane, (uZ0 - z) / uSpZ);
  vec3 wp = C + T * (uLaneX + p.x) + U * (h + p.y + flutter + bob) + vec3(0.0, 0.0, p.z);
  vec4 clip = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  vNormalL = vec3(0.0, 1.0, 0.0);
  vLocal = vec3(0.0);
  vWorld = wp;
  vPool = 0.0;
  vUv = uv;
  vWall = wallOf(th);
  vPxM = pxPerMetre(clip);
  vDrum = vec2(z, colS(col));
  vCol = yours ? -1.0 : lane;
  vShelf = 0.0;
  vKind = 2;
  gl_Position = clip;
}
`;

// ink rails: a screen-width ribbon under every lane, straight pieces plus the junction hops.
// position.x = t along the piece (0..1), position.y = side (-1..1). Instances: [straight | junction] x lane x seg.
export const railVert = /* glsl */ `
${common}
${varyings}
${laneCommon}
uniform float uSegs;        // segments per lane
uniform float uSeg0;        // index of the first segment
uniform float uRailPx;      // ribbon width in device px
out float vAcross;
float gO0, gO1;
// point on the rail piece at parameter t (junction pieces follow the sheets' S-curve between lanes)
vec3 railAt(float lane, float seg, bool junction, float t, out float col){
  float zz;
  if (junction){
    zz = (seg + 0.28 * t) * uSegLen;
    col = lane + mix(gO0, gO1, t * t * (3.0 - 2.0 * t));
  } else {
    zz = (seg + t) * uSegLen;
    col = lane;
  }
  float zzMin = -uZStart, zzMax = uLaneLen - uZStart;
  // your lane's rule stops where its ramp starts: drawn in 2.6 m straight pieces it would cut up through the
  // sheets on the ramp's bend (the queue there overlaps, so it hides the rule anyway)
  if (lane < 0.5) zzMin = max(zzMin, -uZ0 + 3.6);
  zzMin = max(zzMin, -cameraPosition.z + 0.4);         // never behind the eye
  float z = -clamp(zz, zzMin, max(zzMax, zzMin));
  float h = (lane < 0.5 ? yourLaneH(z) : laneHAt(col)) - 0.03;
  return lanePoint(col, z, h);
}
void main(){
  float id = float(gl_InstanceID);
  float per = uCols * uSegs;
  bool junction = id >= per;
  float j = junction ? id - per : id;
  float sj = floor((j + 0.5) / uCols);
  float lane = j - sj * uCols;
  float seg = sj + uSeg0;
  float t = position.x;
  gO0 = hopAt(lane, seg - 1.0, 1.0);
  gO1 = hopAt(lane, seg, 1.0);
  // a ledger rule runs under your lane and the two chains overhead only; the other floor lanes show as sheets
  if ((junction && gO0 == gO1) || (lane > 0.5 && chainLane(lane) < 0.5)){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  // keep each piece in front of the eye (by view depth, so overhead lanes stop short of the camera
  // plane too): a ribbon must never cross behind the camera
  float cA, cB;
  float dA = -(viewMatrix * vec4(railAt(lane, seg, junction, 0.0, cA), 1.0)).z;
  float dB = -(viewMatrix * vec4(railAt(lane, seg, junction, 1.0, cB), 1.0)).z;
  if (dA < 1.0 && dB < 1.0){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float tLim = (1.0 - dA) / (dB - dA);
  if (dA < 1.0) t = mix(tLim, 1.0, t);
  else if (dB < 1.0) t = mix(0.0, tLim, t);
  float col, col2;
  vec3 P = railAt(lane, seg, junction, t, col);
  // screen-space ribbon: offset perpendicular to the projected direction of the lane
  float dt = junction ? 0.04 : 0.02;
  vec3 Pa = railAt(lane, seg, junction, max(t - dt, 0.0), col2);
  vec3 Pb = railAt(lane, seg, junction, min(t + dt, 1.0), col2);
  float z = P.z;
  vec4 c1 = projectionMatrix * viewMatrix * vec4(P, 1.0);
  vec4 ca = projectionMatrix * viewMatrix * vec4(Pa, 1.0);
  vec4 cb = projectionMatrix * viewMatrix * vec4(Pb, 1.0);
  vec2 sa = ca.xy / max(ca.w, 1e-3) * uRes;
  vec2 sb = cb.xy / max(cb.w, 1e-3) * uRes;
  vec2 d = sb - sa;
  d = length(d) > 1e-4 ? normalize(d) : vec2(1.0, 0.0);
  vec2 n = vec2(-d.y, d.x);
  float halfW = 0.5 * uRailPx + 0.75;   // + AA fringe
  c1.xy += n * position.y * halfW * 2.0 / uRes * c1.w;
  vNormalL = vec3(0.0, 1.0, 0.0);
  vLocal = vec3(0.0);
  vWorld = P;
  vPool = junction ? 1.0 : 0.0;     // rails: the junction flag
  vUv = vec2(t, position.y * 0.5 + 0.5);
  vWall = wallOf(phiOf(colS(col)));
  vPxM = pxPerMetre(c1);
  vDrum = vec2(z, colS(col));
  vAcross = position.y * halfW;
  vCol = lane;
  vShelf = 0.0;
  vKind = 4;
  gl_Position = c1;
}
`;

// objects on your desk: world axes == desk axes (your desk sits at angle 0)
export const objVert = /* glsl */ `
${common}
${varyings}
uniform vec3 uDeskCenter;
uniform float uIsSheet;
void main(){
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
  m = m * instanceMatrix;
  #endif
  vec4 wp = m * vec4(position, 1.0);
  vec4 clip = projectionMatrix * viewMatrix * wp;
  vNormalL = normalize((m * vec4(normal, 0.0)).xyz);
  vLocal = wp.xyz - uDeskCenter;
  vWorld = wp.xyz;
  vPool = poolAmp(0.0, 0.0);
  vUv = uv;
  vWall = 0.0;
  vPxM = 1e4;
  vDrum = vec2(wp.z, wp.x - uSOff);
  vCol = -1.0;
  vShelf = 0.0;
  vMark = 0.0;
  vLogoFlash = vec2(0.0);   // nothing on your desk takes a run's colour
  vKind = uIsSheet > 0.5 ? 2 : 0;
  gl_Position = clip;
}
`;
