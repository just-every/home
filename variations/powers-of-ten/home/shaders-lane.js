// Vertex side of the ledger-engraving world, the floor: the drum surface, sheets advected along lanes and the ink
// rails under the lanes.
import { common } from './glsl-common.js';
import { varyings } from './vert-common.js';

export const drumVert = /* glsl */ `
${common}
${varyings}
void main(){
  // position.x = arc length s in [-uPer/2, uPer/2] (seam overhead), position.z = axial coordinate
  float s = position.x;
  float z = position.z;
  vec3 wp = drumAt(s, 0.0, z);
  vec4 clip = projectionMatrix * viewMatrix * vec4(ringWrap(wp), 1.0);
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
    vec2 card = z > uZ0 - 9.0 ? yourCard(z) : vec2(uLaneH, 0.0);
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
  vec4 clip = projectionMatrix * viewMatrix * vec4(ringWrap(wp), 1.0);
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
  float dA = -(viewMatrix * vec4(ringWrap(railAt(lane, seg, junction, 0.0, cA)), 1.0)).z;
  float dB = -(viewMatrix * vec4(ringWrap(railAt(lane, seg, junction, 1.0, cB)), 1.0)).z;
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
  vec4 c1 = projectionMatrix * viewMatrix * vec4(ringWrap(P), 1.0);
  vec4 ca = projectionMatrix * viewMatrix * vec4(ringWrap(Pa), 1.0);
  vec4 cb = projectionMatrix * viewMatrix * vec4(ringWrap(Pb), 1.0);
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
