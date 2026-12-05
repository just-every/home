// Vertex stages of the large scales: the tubes (one instanced primitive for all 35 x 35), the band's ground tiles
// (one instance per ring segment) and the giant desk and sheet. Tubes and tiles are laid out flat and wrapped round
// the ring (ringWrap, glsl-common.js); the desk is plain world space.
import { common } from './glsl-common.js';

const varyings = /* glsl */ `
out vec3 vW;          // world position
out vec3 vN;          // world normal
out vec3 vL;          // local position (tube frame, tile frame, desk metres)
out vec3 vF;          // flat position (before the wrap)
out vec2 vUv;
flat out float vLane;
flat out float vSeg;
flat out float vKind; // 0 tube shell, 1 tube end rim, 10 ground, 11 band outside, 12 band rim, 20 desk, 21 sheet
`;

const laneGlsl = /* glsl */ `
uniform float uLanes, uLaneP, uLaneK, uSegLen, uMouth;
// each lane's tubes start at their own place along the ring, so the cross streets never line up (yours at 0)
float laneOff(float lane){ return abs(lane - uLaneK) < 0.5 ? 0.0 : floor(hash12(vec2(lane, 3.7)) * 6.0) / 6.0 * uSegLen; }
`;

// position: tube frame (x across, y up from the tube's centre line, z from 0 at the front to -L), part in 'part'
export const tubeVert = /* glsl */ `
${common}
${varyings}
${laneGlsl}
in float part;
void main(){
  float id = float(gl_InstanceID);
  float seg = floor((id + 0.5) / uLanes);
  float lane = id - seg * uLanes;
  vec3 p = position;
  vec3 f = vec3((lane - uLaneK) * uLaneP + p.x, p.y, uMouth - seg * uSegLen - laneOff(lane) + p.z);
  vec3 w = ringWrap(f);
  vW = w; vN = ringWrapN(normal, f.z); vL = p; vF = f; vUv = uv;
  vLane = lane; vSeg = seg; vKind = part;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;

// position: tile frame (x across the band, y from the ground, z from 0 to -SEG); part 10 inner, 11 outer, 12 rim
export const tileVert = /* glsl */ `
${common}
${varyings}
${laneGlsl}
in float part;
void main(){
  float seg = float(gl_InstanceID);
  vec3 p = position;
  vec3 f = vec3(p.x, uGround + p.y, uMouth + 140.0 - seg * uSegLen + p.z);
  vec3 w = ringWrap(f);
  vW = w; vN = ringWrapN(normal, f.z); vL = p; vF = f; vUv = uv;
  vLane = floor((p.x + 0.5 * uLaneP) / uLaneP) + uLaneK; vSeg = seg; vKind = part;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;

// the giant desk and its sheet: ordinary meshes in world metres
export const giantVert = /* glsl */ `
${common}
${varyings}
uniform float uPart;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vL = position; vF = normal; vUv = uv;   // vF: the desk's own normal
  vLane = 0.0; vSeg = 0.0; vKind = uPart;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
