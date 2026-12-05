// Vertex side of the ledger-engraving world, the desks: desks placed on the drum from grid ids, their standing
// logos, and your desk's objects. The lanes, drum and rails are in shaders-lane.js; the one fragment shader lives
// in inkfrag.js.
import { common } from './glsl-common.js';
import { colourGlsl } from './colour-glsl.js';
import { varyings, deskFrame } from './vert-common.js';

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
  // a shelf is one solid engraved block: the top slab's lower edge drops to SHELF_LO and the body
  // folds flat into it (its faces become zero-area), so the shelf is a deep box, not a stepped tray
  if (!lamp && position.y < uDeskTop - 0.001) p.y = mix(p.y, SHELF_LO, k);
  p *= F.sc;
  vec3 wp = deskPoint(F, p);
  // a decision travels through the world: each desk lifts as the wave passes and settles back
  if (!own) wp += F.N * (0.45 * waveAt(col, row));
  vec4 clip = projectionMatrix * viewMatrix * vec4(ringWrap(wp), 1.0);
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
  // where the floor turns into the wall the surface is left bare
  if (bandCol(F.ph0) > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#ifdef DESK_LOGO
  // the standing logo takes the lamp's place on every other desk
  if (lamp) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#endif
  // your desk has no lamp: the sheet, its pad and the two buttons are the desk
  if (lamp && own) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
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
void main(){
  float id = float(gl_InstanceID);
  float row = floor((id + 0.5) / uCols);
  float col = id - row * uCols;
  Desk F = deskFrame(col, row);
  float k = F.k;
  vec2 lampAt = mix(vec2(0.6, -0.32) * F.foot, vec2(0.0, -0.05), k);
  float yb = uDeskTop * mix(DESK_H, 1.0, k);
  float S = mix(0.36, 0.44, k), TH = 0.05;
  vec3 p = layer > 1.5
    ? vec3(lampAt.x + position.x * 0.16 * S, yb + 0.06 * (1.0 + position.y), lampAt.y + position.z * 0.05)
    : vec3(lampAt.x + position.x * S, yb + 0.06 + position.y * S, lampAt.y + position.z * TH);
  p *= F.sc;
  vec3 wp = deskPoint(F, p) + F.N * (0.45 * waveAt(col, row));
  vec4 clip = projectionMatrix * viewMatrix * vec4(ringWrap(wp), 1.0);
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
  if (F.own || bandCol(F.ph0) > 0.5 || F.sc < 0.5 || vPxM * S * F.sc < 6.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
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
  vShelf = 0.0;
  vMark = 0.0;
  vLogoFlash = vec2(0.0);   // nothing on your desk takes a run's colour
  vKind = uIsSheet > 0.5 ? 2 : 0;
  gl_Position = clip;
}
`;
