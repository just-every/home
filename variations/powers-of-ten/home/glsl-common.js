// GLSL shared by every vertex and fragment stage: drum constants, hashing, twist, lamp-pool amplitude.
import { MARK_COLS, MARK_ROWS, MARK_CELL, COLUMN_MARK, COLUMN_DISTRICT, COLUMN_WORN, MARKS, HALL } from './district-data.js';
const f = (x) => x.toFixed(1);
// shared by vertex and fragment stages
export const common = /* glsl */ `
uniform float uTime;
uniform float uF;         // half-width of the flat floor (the drum's cross-section is a stadium)
uniform float uRw;        // radius of the curved walls
uniform float uPer;       // perimeter of the cross-section
uniform float uSOff;      // column 0 runs this far right of the floor's centre line
uniform float uSpS;       // column pitch round the perimeter
uniform float uCols;
uniform float uSpZ;
uniform float uZ0;
uniform float uRows;
uniform float uTwist;
uniform vec2 uRes;
uniform vec3 uHover;      // col, row, amount
uniform vec4 uPing;       // col, row, startTime, unused
uniform float uTint;      // how much of each column's second ink is printed (rises with the camera)
uniform float uReveal;    // on load the engraving prints outward from the near floor: metres reached so far
// lanes (sheets, rails, and the shadows they cast on desk tops)
uniform float uLaneT;     // integrated clock for every lane
uniform float uSp;
uniform float uLaneLen;
uniform float uZStart;
uniform float uSpeed;
uniform float uLaneX;
uniform float uLaneH;
uniform float uDeskTop;

// the ring (ring.js): the whole flat world (hall, city) is wrapped round a ring of radius uRingR whose axis runs along x
uniform float uRingR;
uniform float uGround;
vec3 ringWrap(vec3 p){
  float th = p.z / uRingR, r = uRingR - (p.y - uGround);
  return vec3(p.x, uGround + uRingR - r * cos(th), r * sin(th));
}
vec3 ringWrapN(vec3 n, float z){
  float th = z / uRingR, c = cos(th), s = sin(th);
  return vec3(n.x, n.y * c + n.z * s, -n.y * s + n.z * c);
}

const float TAU = 6.28318530718;
const float PI = 3.14159265359;
// footprint of a floor desk (width, depth), relative to the desk box
const vec2 DESK_FOOT = vec2(0.8, 0.85);
const float DESK_H = 1.12;   // floor desks stand a little taller than the standard
const vec2 SHELF_FOOT = vec2(0.6, 0.55);   // wall shelves (before they are drawn at twice the size)
// lamps on the floor desks: radius and height, relative to the lamp box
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
// s is arc length round the perimeter from column 0, z runs down the axis.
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
// the hall's twist about its axis (world.js TWIST_MAX): the far drum turned round its perimeter, the floor near you
// untouched (metres of s)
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
// The hall belongs to one tool (district-data.js): the middle three rows of the floor carry its mark, a couple of rows
// either side carry other tools, and every other column carries the hall's tool again. Each column takes the second
// ink of the department its tool serves; a column coordinate c (column centres at integers) is column floor(c + 0.5).
const float COLDIST[45] = float[45](${COLUMN_DISTRICT.map(f).join(', ')});
float districtOf(float col){ return COLDIST[int(mod(floor(col + 0.5), 45.0))]; }
// each department's second ink: low-saturation spot colours, as on a printed map
// (billing, books, status, hiring, orders, contracts, IT desk, field service, support); billing's leans to Nectar's peach
const vec3 DINK[9] = vec3[9](
  vec3(0.76, 0.47, 0.30), vec3(0.42, 0.55, 0.35), vec3(0.33, 0.48, 0.64), vec3(0.56, 0.35, 0.48),
  vec3(0.55, 0.53, 0.25), vec3(0.41, 0.38, 0.63), vec3(0.29, 0.53, 0.56), vec3(0.57, 0.40, 0.28),
  vec3(0.24, 0.53, 0.43)
);
const vec2 MGRID = vec2(${f(MARK_COLS)}, ${f(MARK_ROWS)});
const float MBOX = ${(104 / MARK_CELL / 2).toFixed(5)};   // half a mark's box, as a fraction of its cell
// which tool's mark a desk carries: one tool per column (district-data.js), the same all the way down it
const float COLMARK[45] = float[45](${COLUMN_MARK.map(f).join(', ')});
float markFor(float col, float row){ return COLMARK[int(mod(floor(col + 0.5), 45.0))]; }
// the columns that wear their tool's colour all the time (the middle rows and the rows beside them): 1, else 0
const float COLWORN[45] = float[45](${COLUMN_WORN.map(f).join(', ')});
float wornOf(float col){ return COLWORN[int(mod(floor(col + 0.5), 45.0))]; }
const float HALL_MARK = ${f(MARKS.indexOf(HALL.tool))};   // the hall's own tool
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
  float dir = mod(lane, 2.0) < 0.5 ? 1.0 : -1.0;
  float lt = laneClock(lane, uLaneT);
  float ph = hash12(vec2(lane, 5.0)) * uSp;
  return (uZStart - z - ph + dir * lt * uSpeed) / uSp + 0.5;
}
// the heartbeat: each desk's pool clears once every ~16 s and fills back in over ~1.6 s. Only desks that
// still read as desks flash: the heartbeat fades out between 22 and 40 m from the eye, so the far field
// stays an even texture rather than a scatter of tiny white pops
float heartbeat(float col, float row){
  float near = 1.0 - smoothstep(22.0, 40.0, distance(drumAt(colS(col), 0.0, uZ0 - row * uSpZ), cameraPosition));
  float ph = fract(uTime / 16.0 + hash12(vec2(col, row)) * 7.31);
  return near > 0.0 ? smoothstep(0.0, 0.012, ph) * exp(-ph * 10.0) * near : 0.0;
}
// what answers you at desk (col,row): hover + click ping
float deskCall(float col, float row){
  float hov = step(abs(col - uHover.x) + abs(row - uHover.y), 0.5) * uHover.z;
  float pt = uTime - uPing.z;
  float ping = step(abs(col - uPing.x) + abs(row - uPing.y), 0.5) * step(0.0, pt) * exp(-pt * 1.4);
  return 0.55 * hov + 0.9 * ping;
}
// lamp-pool amplitude for desk (col,row): idle glow + heartbeat flash + what answers you there
float poolAmp(float col, float row){ return 0.2 + 1.1 * heartbeat(col, row) + deskCall(col, row); }
`;

