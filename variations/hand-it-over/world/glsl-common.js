// GLSL shared by every vertex and fragment stage: drum constants, hashing, twist, lamp-pool amplitude.
import { DISTRICTS, MARK_START, MARK_COLS, MARK_ROWS, MARK_CELL, COLUMN_MARK, MARKS } from './district-data.js';
const f = (x) => x.toFixed(1);
// shared by vertex and fragment stages
export const common = /* glsl */ `
uniform float uTime;
uniform float uF;         // half-width of the flat floor (the drum's cross-section is a stadium)
uniform float uRw;        // radius of the curved walls
uniform float uPer;       // perimeter of the cross-section
uniform float uSOff;      // your lane runs this far right of the floor's centre line, so the right wall is nearer
uniform float uSpS;       // column pitch round the perimeter
uniform float uCols;
uniform float uSpZ;
uniform float uZ0;
uniform float uRows;
uniform float uTwist;
uniform vec2 uRes;
uniform vec3 uHover;      // col, row, amount
uniform vec4 uPing;       // col, row, startTime, unused
uniform float uRingFront; // metres from your desk, <0 = off
uniform float uRingAmp;
uniform float uTint;      // districts: how much of each district's second ink is printed (rises with the camera)
uniform vec4 uLit[9];     // the lever (lit.js): per district, light from, light to, the time the change started, its notch's force (0..1)
uniform float uAll;       // everything handed over (lit.js, eased 0..1): the colour goes from lit to blazing
uniform float uBlast;     // the time everything was handed over (<0 never): the white-hot front's start
uniform float uDistT[9];  // per district lane clock: it only runs while the district is lit (lit.js)
uniform vec4 uLocal;      // reject: a smaller answer down one district (front m, amp, district, unused)
uniform float uReveal;    // on load the engraving prints outward from your desk: metres reached so far
// lanes (sheets, rails, and the shadows they cast on desk tops)
uniform float uYourT;     // integrated clock for the lane that runs over your desk
uniform float uSp;
uniform float uLaneLen;
uniform float uZStart;
uniform float uSpeed;
uniform float uLaneX;
uniform float uLaneH;
uniform float uDeskTop;
uniform float uOwn;       // your desk is this much bigger than the standard desk, in every dimension

uniform vec2 uVP;         // vanishing point of the drum axis, NDC
uniform float uFocal;     // focal length, device px

const float TAU = 6.28318530718;
const float PI = 3.14159265359;
// footprint of every desk but yours (width, depth), relative to yours
const vec2 DESK_FOOT = vec2(0.8, 0.85);
const float DESK_H = 1.12;   // floor desks stand a little taller than the standard
const vec2 SHELF_FOOT = vec2(0.6, 0.55);   // wall shelves (before they are drawn at twice the size)
// lamps on every desk but yours: radius and height, relative to yours
const vec2 LAMP_SCALE = vec2(1.0, 1.1);
// wall shelves: a solid engraved block from local y SHELF_LO to the desk top, its lamp hanging under its centre
const float SHELF_LO = 0.28;
const vec2 SHELF_LAMP = vec2(1.1, 1.3);

float hash12(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
// The cross-section: a level floor, walls that curve up with radius uRw, and a ceiling.
// s is arc length round the perimeter from your lane (column 0), z runs down the axis.
// The floor's centre line is at s = -uSOff.
float wrapS(float s){ return s - uPer * floor(s / uPer + 0.5); }
// angle of the inward normal: 0 on the floor, +-pi/2 up the side walls, +-pi on the ceiling
float phiOf(float s){
  s = wrapS(s + uSOff);
  float a = abs(s);
  float ph = a <= uF ? 0.0 : min((a - uF) / uRw, PI);
  return s < 0.0 ? -ph : ph;
}
// point at height h above the surface (along the inward normal)
vec3 drumAt(float s, float h, float z){
  float ph = phiOf(s);
  s = wrapS(s + uSOff);
  float a = abs(s), sg = s < 0.0 ? -1.0 : 1.0;
  vec2 p;
  if (a <= uF) p = vec2(s, -uRw);
  else if (a < uF + PI * uRw){ float q = (a - uF) / uRw; p = vec2(sg * (uF + uRw * sin(q)), -uRw * cos(q)); }
  else p = vec2(sg * (uF - (a - uF - PI * uRw)), uRw);
  return vec3(p + vec2(-sin(ph), cos(ph)) * h, z);
}
float colS(float col){ return wrapS(col * uSpS); }
// slow bounded twist: the far drum slides round its perimeter, the floor near you stays put (metres of s)
float twistAt(float z){ return uTwist * smoothstep(25.0, 320.0, -z) * uPer / TAU; }
// 0 on the floor, 1 from the upper walls over the top
float wallOf(float ph){ return smoothstep(0.35, 1.15, abs(ph)); }
// a column's role by its (untwisted) normal angle, so it never pops: floor desks, a bare band where the
// floor turns into the wall, then shelves that jut level from the wall
float shelfCol(float ph0){ return step(0.58, abs(ph0)); }
float bandCol(float ph0){ return step(0.3, abs(ph0)) * (1.0 - shelfCol(ph0)); }
// lanes: every floor aisle carries one; overhead only two chains of touching sheets run, one up each wall
const float CHAIN_A = 16.0;   // on the ceiling, right of the vault's centre
const float CHAIN_B = 30.0;   // high up the left wall
float floorLane(float lane){ return 1.0 - step(0.02, abs(phiOf(colS(lane)))); }
float chainLane(float lane){ return max(1.0 - step(0.5, abs(lane - CHAIN_A)), 1.0 - step(0.5, abs(lane - CHAIN_B))); }
float laneShown(float lane){ return max(floorLane(lane), chainLane(lane)); }
// districts: nine bands of five columns round the drum, your lane at the centre of district 0 (billing).
// A column coordinate c (column centres at integers) is in district floor((c + 2.5) / 5) mod 9.
const float DCOLS = 5.0;
float districtOf(float col){ return mod(floor((col + 0.5 * DCOLS) / DCOLS), uCols / DCOLS); }
// each district's second ink: low-saturation spot colours, as on a printed map
// (billing, books, status, hiring, orders, contracts, IT desk, field service, support)
const vec3 DINK[9] = vec3[9](
  vec3(0.69, 0.53, 0.23), vec3(0.42, 0.55, 0.35), vec3(0.33, 0.48, 0.64), vec3(0.56, 0.35, 0.48),
  vec3(0.55, 0.53, 0.25), vec3(0.41, 0.38, 0.63), vec3(0.29, 0.53, 0.56), vec3(0.57, 0.40, 0.28),
  vec3(0.24, 0.53, 0.43)
);
// the lever's light: a district switching on (or off) changes from the eye outward, a front racing down the hall to
// the horizon in about a second and a half. 0 = unlit pencil, 1 = lit.
// Each notch's front runs a little faster than the one before (w: the notch's force).
float litFront(float t){ return t < 0.0 ? -1.0 : 18.0 * t + 230.0 * t * t; }
float litLevel(float col, float dist){
  vec4 L = uLit[int(districtOf(col))];
  float R = litFront((uTime - L.z) * (0.75 + 0.75 * L.w));
  return mix(L.x, L.y, 1.0 - smoothstep(R - 14.0, R + 2.0, dist));
}
// the bright band riding the front of a district as it lights
float litBand(float col, float dist){
  vec4 L = uLit[int(districtOf(col))];
  if (L.y <= L.x) return 0.0;
  float a = uTime - L.z;
  float R = litFront(a * (0.75 + 0.75 * L.w)), w = 6.0 + 0.12 * R;
  float x = (dist - R + 0.5 * w) / w;
  return (0.45 + 0.75 * L.w) * exp(-x * x) * (1.0 - smoothstep(1.2, 2.2, a));
}
// everything: a white-hot front from your desk out to the horizon and round the vault, with a glow behind it.
// d: metres from your desk across the drum's surface
float blastAt(float d){
  float a = uTime - uBlast;
  if (uBlast < 0.0 || a < 0.0 || a > 3.2) return 0.0;
  float R = 16.0 * a + 130.0 * a * a, w = 4.0 + 0.2 * R;
  float x = (d - R) / w;
  float glow = d < R ? 0.55 * exp(-(R - d) / (8.0 + 0.4 * R)) : 0.0;
  return min(exp(-x * x) + glow, 1.0) * (1.0 - smoothstep(1.6, 3.2, a));
}
// a colour pushed further from its grey (k > 1 saturates)
vec3 satur(vec3 c, float k){ return clamp(mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, k), 0.0, 1.0); }
// each district's pastel, its paper once the lever has handed it over (district-data.js)
const vec3 DPASTEL[9] = vec3[9](${DISTRICTS.map((d) => `vec3(${[1, 3, 5].map((i) => (parseInt(d.pastel.slice(i, i + 2), 16) / 255).toFixed(3)).join(', ')})`).join(', ')});
// each district's seed tools in the mark atlas: first index and count (from district-data.js)
const float MSTART[9] = float[9](${MARK_START.map(f).join(', ')});
const float MCOUNT[9] = float[9](${DISTRICTS.map((d) => f(d.tools.length)).join(', ')});
const int MTOTAL = ${MARK_START[8] + DISTRICTS[8].tools.length};
const vec2 MGRID = vec2(${f(MARK_COLS)}, ${f(MARK_ROWS)});
const float MBOX = ${(104 / MARK_CELL / 2).toFixed(5)};   // half a mark's box, as a fraction of its cell
// which tool's mark a desk carries: one tool per column (district-data.js), the same all the way down it
const float COLMARK[45] = float[45](${COLUMN_MARK.map(f).join(', ')});
float markFor(float col, float row){ return COLMARK[int(mod(floor(col + 0.5), 45.0))]; }
// each mark's own colour as a pastel, the wash its desk takes as it lights; w: 1 when the mark carries colour (marks.js)
uniform vec4 uWash[${MARKS.length}];
// each district's own rhythm of sheet traffic: a base rate, and a pulse (0 = steady, >0 = move then pause)
const float DRATE[9] = float[9](1.0, 0.7, 1.5, 0.55, 1.2, 0.5, 0.9, 0.8, 1.3);
const float DSTEP[9] = float[9](0.0, 0.0, 1.0, 0.0, 0.5, 1.0, 0.0, 0.0, 0.0);
float laneClock(float lane){
  int d = int(districtOf(lane));
  float x = uDistT[d] * DRATE[d];
  // stepped districts advance one sheet in a short glide, then rest (status checks, contract reviews)
  float st = floor(x) + smoothstep(0.0, 0.35, fract(x));
  return mix(x, st, DSTEP[d]);
}

// along-lane coordinate of lane 'lane' at axial z, in sheet periods; a sheet is centred where fract = 0.5
float laneCoord(float lane, float z){
  bool yours = lane < 0.5;
  float dir = mod(lane, 2.0) < 0.5 ? 1.0 : -1.0;
  float lt = yours ? uYourT : laneClock(lane);
  float ph = yours ? 0.0 : hash12(vec2(lane, 5.0)) * uSp;
  return (uZStart - z - ph + dir * lt * uSpeed) / uSp + 0.5;
}
// the answer to a decision, at desk (col, row): approve sends a ring out from your desk round the drum and
// down its length; reject sends a smaller pulse down the one district the sheet came from
float waveAt(float col, float row){
  float b = 0.0;
  if (uRingFront >= 0.0){
    float c = mod(col + uCols * 0.5, uCols) - uCols * 0.5;
    float d = length(vec2(c * uSpS, row * uSpZ));
    float x = (d - uRingFront) / mix(3.0, 8.0, smoothstep(5.0, 60.0, uRingFront));
    b += uRingAmp * exp(-x * x);
  }
  if (uLocal.x >= 0.0 && abs(districtOf(col) - uLocal.z) < 0.5){
    float x = (row * uSpZ - uLocal.x) / 4.0;
    b += uLocal.y * exp(-x * x);
  }
  return b;
}
// the heartbeat: each desk's pool clears once every ~16 s and fills back in over ~1.6 s. Only desks that
// still read as desks flash: the heartbeat fades out between 22 and 40 m from the eye, so the far field
// stays an even texture rather than a scatter of tiny white pops
float heartbeat(float col, float row){
  float dd = distance(drumAt(colS(col), 0.0, uZ0 - row * uSpZ), cameraPosition);
  float near = (1.0 - smoothstep(22.0, 40.0, dd)) * litLevel(col, dd);   // an unlit district has no heartbeat
  float ph = fract(uTime / 16.0 + hash12(vec2(col, row)) * 7.31);
  return near > 0.0 ? smoothstep(0.0, 0.012, ph) * exp(-ph * 10.0) * near : 0.0;
}
// what answers you at desk (col,row): hover + click ping + the signing ring
float deskCall(float col, float row){
  float hov = step(abs(col - uHover.x) + abs(row - uHover.y), 0.5) * uHover.z;
  float pt = uTime - uPing.z;
  float ping = step(abs(col - uPing.x) + abs(row - uPing.y), 0.5) * step(0.0, pt) * exp(-pt * 1.4);
  return 0.55 * hov + 0.9 * ping
    + 1.4 * waveAt(col, row);
}
// lamp-pool amplitude for desk (col,row): idle glow + heartbeat flash + what answers you there
float poolAmp(float col, float row){ return 0.2 + 1.1 * heartbeat(col, row) + deskCall(col, row); }
`;

