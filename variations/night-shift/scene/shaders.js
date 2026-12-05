// Vertex side of the ledger-engraving world: desks placed on the drum from grid ids,
// the drum surface, sheets advected along lanes, the ink rails under the lanes, and your desk's objects.
// The one fragment shader lives in inkfrag.js.
import { common } from './glsl-common.js';
import { colourGlsl } from './colour-glsl.js';

export const varyings = /* glsl */ `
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
flat out float vSc;    // how large the desk is drawn (1 on the floor, WALL_SC on the wall's tiers)
flat out float vMark;  // the seed tool's mark this desk carries (atlas index)
flat out vec3 vMarkW;  // flat-mark mode: weight of the top, the z face and the x face (one face, cross-faded)
flat out vec2 vMarkS;  // which z face and which x face look at the camera (+-1)
flat out vec3 vScale;  // metres per local desk unit (x, y, z)
flat out float vFlip;  // -1 where the desk's local up points down the world (desks overhead): marks turn over
flat out float vNear;  // a wall desk fading in as it leaves the eye's near field (uWallNear); 1 for everything else
float pxPerMetre(vec4 clip){ return 0.5 * uRes.y * projectionMatrix[1][1] / max(clip.w, 1e-3); }
`;

// where desk (col, row) stands: its frame on the drum, its footprint and scale. Every desk, on the floor, up the
// walls and over the vault, stands in the drum's own frame: its up is the drum's inward normal there, so its top faces
// the hall's axis and its lamp stands on that top. Shared by the desks and by the city's lamps (lamps.js).
export const deskFrame = /* glsl */ `
struct Desk { vec3 C; vec3 N; vec3 T; vec3 U; float sc; vec2 foot; bool own; float wall; float s0; float zc; float ph0; };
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
  F.T = vec3(cos(th), sin(th), 0.0);
  F.U = F.N;
  // your desk is the big one; every other desk is smaller; the wall's tiers are drawn larger (deskScale)
  F.own = col < 0.5 && row < 0.5;
  F.foot = F.own ? vec2(uOwn) : DESK_FOOT;
  F.sc = F.own ? 1.0 : deskScale(col, F.ph0);
  return F;
}
vec3 deskPoint(Desk F, vec3 p){ return F.C + F.T * p.x + F.U * p.y + vec3(0.0, 0.0, p.z); }
// the wall's tiers start some way down the hall in the hero (wallNearK, glsl-common.js): desk and lamp alike
float wallNear(Desk F){ return F.sc < 1.05 ? 1.0 : wallNearK(F.C, F.N); }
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
  vec3 p = position;
  vec2 lampC = vec2(0.6, -0.32);
  bool lamp = length(position.xz - lampC) < 0.16 && position.y > 0.775;
  // the lamp stands on the desk's top at its back right corner; yours too, behind the Go home switch on the front
  // corner (OWN_LAMP)
  vec2 lampAt = own ? OWN_LAMP * uOwn : lampC * F.foot;
  vec2 ls = own ? vec2(uOwn) : LAMP_SCALE;
  p.xz = lamp ? lampAt + (position.xz - lampC) * ls.x : p.xz * F.foot;
  if (lamp && !own) p.y = uDeskTop + (p.y - uDeskTop) * ls.y;
  float ys = own ? uOwn : DESK_H;
  p.y *= ys;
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
  vSc = F.sc;
  vNear = wallNear(F);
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
  // where the floor turns into the wall the surface is left bare, and so are the wall columns between the tiers
  if (bandCol(F.ph0) > 0.5 || F.sc < 0.5 || abs(F.ph0) > uSkyPh || vNear < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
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
  vSc = 1.0;
  vNear = 1.0;
  vKind = 1;
  gl_Position = clip;
}
`;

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
  vSc = 1.0;
  vNear = 1.0;
  vMark = 0.0;
  vLogoFlash = vec2(0.0);   // nothing on your desk takes a run's colour
  vKind = uIsSheet > 0.5 ? 2 : 0;
  gl_Position = clip;
}
`;
