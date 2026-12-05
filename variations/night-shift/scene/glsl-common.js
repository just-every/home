// GLSL shared by every vertex and fragment stage: drum constants, hashing, twist, lamp-pool amplitude.
import { nightGlsl } from './night-glsl.js';
import { TWIST } from './twist.js';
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
uniform vec2 uFocus;      // ?tool=<slug>: column, amount (0 = off). Its desks glow in a slow wave and its logos keep their colours
uniform float uRingFront; // metres from your desk, <0 = off
uniform float uRingAmp;
uniform float uTint;      // districts: how much of each district's second ink is printed (rises with the camera)
uniform vec4 uLocal;      // reject: a smaller answer down one district (front m, amp, district, unused)
uniform float uReveal;    // on load the engraving prints outward from your desk: metres reached so far
// lanes (sheets, rails, and the shadows they cast on desk tops)
uniform float uLaneT;     // integrated clock for every lane (surges after a signature)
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
// lamps on every desk but yours: radius and height, relative to yours
const vec2 LAMP_SCALE = vec2(1.0, 1.1);
// where your lamp stands on your desk's top (x, z, in your desk's units): its back right corner, so the Go home
// switch on the front corner (hero.js) never stands in front of it
const vec2 OWN_LAMP = vec2(0.72, -0.4);
// the middle of a lamp's shade in a desk's local frame (pre-scale), where the city's point of light sits (lamps.js)
const float LAMP_GLOW_Y = 1.15;
// and just under its mouth, where the glow of a lamp near the eye moves to (lamps.js)
const float LAMP_MOUTH_Y = 1.0;
// wall desks: every other column of the wall carries a tier of desks drawn larger than the floor's (bare paper shows
// between the tiers). Each stands on the wall in the drum's own frame, its top toward the hall's axis and its lamp
// standing on that top, exactly as a floor desk stands on the floor. Mirrored in colour-run.js (WALL_SC).
const float WALL_SC = 1.4;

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
// the hall's twist (twist.js): the far hall turns about its axis, the near field stays put (metres of s)
float twistAt(float z){ return uTwist * smoothstep(${f(TWIST.D0)}, ${f(TWIST.D1)}, -z) * uPer / TAU; }
// 0 on the floor, 1 from the upper walls over the top
float wallOf(float ph){ return smoothstep(0.35, 1.15, abs(ph)); }
// a column's role by its (untwisted) normal angle, so it never pops: floor desks, a bare band where the
// floor turns into the wall, then the wall's tiers of desks
float wallCol(float ph0){ return step(0.58, abs(ph0)); }
float bandCol(float ph0){ return step(0.3, abs(ph0)) * (1.0 - wallCol(ph0)); }
// how large column col's desks are drawn: 1 on the floor, WALL_SC on the wall's even columns, 0 (no desk) between
float deskScale(float col, float ph0){
  float c = mod(floor(col + 0.5), uCols);
  return mix(1.0, WALL_SC * step(mod(c, 2.0), 0.5), wallCol(ph0));
}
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
float laneClock(float lane, float lt){
  int d = int(districtOf(lane));
  float x = lt * DRATE[d];
  // stepped districts advance one sheet in a short glide, then rest (status checks, contract reviews)
  float st = floor(x) + smoothstep(0.0, 0.35, fract(x));
  return mix(x, st, DSTEP[d]);
}

// along-lane coordinate of lane 'lane' at axial z, in sheet periods; a sheet is centred where fract = 0.5
float laneCoord(float lane, float z){
  bool yours = lane < 0.5;
  float dir = mod(lane, 2.0) < 0.5 ? 1.0 : -1.0;
  float lt = yours ? uYourT : laneClock(lane, uLaneT);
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
  float near = 1.0 - smoothstep(22.0, 40.0, distance(drumAt(colS(col), 0.0, uZ0 - row * uSpZ), cameraPosition));
  float ph = fract(uTime / 16.0 + hash12(vec2(col, row)) * 7.31);
  return near > 0.0 ? smoothstep(0.0, 0.012, ph) * exp(-ph * 10.0) * near : 0.0;
}
// what answers you at desk (col,row): hover + click ping + ?tool= focus + the signing ring
float deskCall(float col, float row){
  float hov = step(abs(col - uHover.x) + abs(row - uHover.y), 0.5) * uHover.z;
  float pt = uTime - uPing.z;
  float ping = step(abs(col - uPing.x) + abs(row - uPing.y), 0.5) * step(0.0, pt) * exp(-pt * 1.4);
  return 0.55 * hov + 0.9 * ping + uFocus.y * step(abs(col - uFocus.x), 0.5) * (0.5 + 0.4 * sin(uTime * 1.6 - row * 0.45))
    + 1.4 * waveAt(col, row);
}
// lamp-pool amplitude for desk (col,row): idle glow + heartbeat flash + what answers you there
float poolAmp(float col, float row){ return 0.2 + 1.1 * heartbeat(col, row) + deskCall(col, row); }
${nightGlsl}
// the wall's tiers through the story (uWallNear): a wall desk at p whose top faces n is left out while it is nearer the
// eye than uWallNear.x m, or (on the tiers up to uWallNear.y radians round the drum) seen so squarely onto its top that its body hides behind it and it reads
// as a flat panel, and fades in past both. Shared by the desks, their shadows on the wall and their lamps.
float wallNearK(vec3 p, vec3 n){
  if (uWallNear.x <= 0.0 && uWallNear.y <= 0.0) return 1.0;
  vec3 v = cameraPosition - p;
  float d = length(v);
  float top = 1.0 - smoothstep(0.4, 0.45, dot(v / d, n));   // narrow: a half-faded desk reads as a ghost square
  float flatK = 1.0 - smoothstep(uWallNear.y - 0.12, uWallNear.y + 1e-3, abs(atan(n.x, n.y)));
  return smoothstep(0.75 * uWallNear.x, uWallNear.x + 1e-3, d) * mix(1.0, top, flatK);
}
uniform vec4 uFlare;     // 3:00 (clock.js): the broken desk (col, row), how red it burns, how green it settles
// how near desk (col, row) is to the flare, in a ring that pulses outward from it
float flareNear(float col, float row){
  float fc = mod(col - uFlare.x + uCols * 0.5, uCols) - uCols * 0.5;
  float fd = length(vec2(fc * uSpS, (row - uFlare.y) * uSpZ));
  float ring = exp(-pow((fd - mod(uTime * 9.0, 30.0)) / 3.0, 2.0)) * uFlare.z;
  return exp(-fd * fd / 45.0) + 0.5 * ring;
}
`;

