// A block's whole life in the vertex stage: lying on the sheet, peeling off in its day's wave, arcing back into the
// room, and running there as a stream. Scroll sets uL (how far each day has gone); uTime only moves the streams.
export const blockVert = /* glsl */ `
in vec3 aCentre;   // rest centre on the sheet (y is the underside)
in vec3 aSize;     // width, thickness, depth
in vec4 aRand;     // day, r1, r2, r3
in vec4 aKind;     // kind, follower index, lane, unused
in vec3 aTilt;     // rest yaw, pitch, roll
uniform float uL[7];
uniform float uHov[7];
uniform float uOrigin[7];
uniform float uTime;
uniform vec4 uSheet;    // zFar, zNear, stream entry z, floor y
uniform vec4 uStream;   // lanes, loop, speed, gap
uniform vec4 uLane;     // x0, x1, height, followers
uniform float uRoomScale;
uniform float uTwist;   // the hall's twist at its far end, radians (hall.js)
uniform float uF, uRw, uPer, uSOff;   // the hall's cross-section (home/world.js): a level floor, curved walls
uniform vec3 uHole;     // z range cleared round the camera for the turn, and how far
out vec2 vFace;
flat out vec2 vFaceSize;
flat out vec3 vDims;
flat out float vFlat;     // 1 on the top face
flat out float vKindF;
flat out float vTone;
out float vDist;
out vec3 vN;

mat3 rotY(float a){ float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotX(float a){ float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rotZ(float a){ float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
const float TAU = 6.28318530718;
// a point h above the hall's surface at arc length s (the world's own section: home/glsl-common.js), and the angle of the
// surface's up there; the streams stand in the hall's frame, so the twist carries them round with the desks
vec3 hallAt(float s0, float h, float z, out float th){
  float x = s0 + uSOff;
  float s = x - uPer * floor(x / uPer + 0.5);
  float a = abs(s), sg = s < 0.0 ? -1.0 : 1.0;
  vec2 p;
  if (a <= uF){ p = vec2(s, -uRw); th = 0.0; }
  else if (a < uF + 3.14159265 * uRw){ float q = (a - uF) / uRw; p = vec2(sg * (uF + uRw * sin(q)), -uRw * cos(q)); th = sg * q; }
  else { p = vec2(sg * (uF - (a - uF - 3.14159265 * uRw)), uRw); th = sg * 3.14159265; }
  return vec3(p + vec2(-sin(th), cos(th)) * h, z);
}
vec3 bez(vec3 a, vec3 b, vec3 c, vec3 d, float t){
  float u = 1.0 - t;
  return u * u * u * a + 3.0 * u * u * t * b + 3.0 * u * t * t * c + t * t * t * d;
}

void main(){
  int day = int(aRand.x + 0.5);
  float L = uL[day], hov = uHov[day];
  float r1 = aRand.y, r2 = aRand.z, r3 = aRand.w;
  float far = (aCentre.z - uSheet.x) / (uSheet.y - uSheet.x);       // 0 at the morning end
  float o = uOrigin[day];
  float delay = 0.62 * (0.82 * abs(far - o) / max(max(o, 1.0 - o), 0.2) + 0.18 * r1);
  float tt = clamp((L - delay) / 0.38, 0.0, 1.0);
  float e = tt * tt * (3.0 - 2.0 * tt);
  float fi = aKind.y;

  // the stream this block runs in: a lane across the room, a phase round its loop, a follower gap behind
  float lane = aKind.z;
  float lx = mix(uLane.x, uLane.y, lane / max(uStream.x - 1.0, 1.0));
  float s = mod(uTime * uStream.z + r1 * uStream.y + fi * uStream.w + r3 * 4.0, uStream.y);
  float sz = uSheet.z - s;
  float twist = uTwist * smoothstep(25.0, 320.0, -sz) * uPer / TAU;
  float thS;
  vec3 stream = hallAt(lx + 0.35 * sin(uTime * 0.6 + r2 * 6.0) - uSOff + twist, uLane.z + 0.5 * r2, sz, thS);

  vec3 rest = aCentre + vec3(0.0, 0.5 * aSize.y, 0.0);
  rest.y += hov * (0.9 + 1.4 * r1) * (1.0 - e);
  vec3 c1 = rest + vec3((r2 - 0.5) * 8.0, 7.0 + 12.0 * r2, -7.0 - 8.0 * r3);
  vec3 c2 = stream + vec3((r1 - 0.5) * 10.0, 9.0 + 9.0 * r3, 26.0 + 16.0 * r1);
  vec3 centre = bez(rest, c1, c2, stream, e);

  // turning over as it goes: a tumble that dies away as the block settles flat in its stream
  float arc = sin(3.14159 * e);
  vec3 tumble = vec3((r1 - 0.5) * 5.0, (r2 - 0.5) * 7.0, (r3 - 0.5) * 5.0);
  vec3 ang = mix(aTilt, vec3(0.0), e) + tumble * arc;
  mat3 R = rotZ(thS * e) * rotY(ang.x) * rotX(ang.y) * rotZ(ang.z);

  float shrink = mix(1.0, uRoomScale, e);
  float follow = (fi < 0.5 ? 1.0 : smoothstep(0.985, 1.0, tt)) * (1.0 - uHole.z * step(uHole.x, centre.z) * step(centre.z, uHole.y));
  vec3 size = aSize * shrink * follow * vec3(1.0, mix(1.0, 1.6, e), 1.0);
  vec3 wp = centre + R * (position * size);

  vec4 mv = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mv;
  vDist = -mv.z;
  vN = normalize(R * normal);
  vKindF = aKind.x;
  vTone = r2;
  vFlat = step(0.5, normal.y);
  // the face's own coordinates in metres, to draw its outline and its words at a fixed pixel weight
  vec3 loc = (position + 0.5) * size;
  if (abs(normal.y) > 0.5){ vFace = loc.xz; vFaceSize = size.xz; }
  else if (abs(normal.x) > 0.5){ vFace = loc.zy; vFaceSize = size.zy; }
  else { vFace = loc.xy; vFaceSize = size.xy; }
  vDims = size;
}
`;
