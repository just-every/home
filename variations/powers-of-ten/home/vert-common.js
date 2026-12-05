// What every vertex stage of the hall shares: the varyings the one fragment shader (inkfrag.js) reads, and the desk
// frame (where a desk stands on the drum from its grid id).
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
export const deskFrame = /* glsl */ `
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
  F.own = col < 0.5 && row < 0.5;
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

