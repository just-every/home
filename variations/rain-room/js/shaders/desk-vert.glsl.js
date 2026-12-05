// The desks' vertex stage: each desk's own heap grows sheet by sheet as the rain lands and, once full, its top lifts
// away as one filed bundle; then the desk is mirrored if it stands right of the aisle and projected through the room's
// camera (far off, turned a little round the vanishing point, as camera.js does), with its own depth so desks and
// slips sort correctly.
import { PART_DEFS } from './desk-parts.glsl.js';
import { TRAY } from '../config.js';

export const DESK_VERT = /* glsl */`
precision highp float;
${PART_DEFS}
attribute vec4 aUV;        // face coordinates (units) and the face's size
attribute vec4 aMeta;      // part, id (heap layer, prop or wall), inked edges, variant
attribute vec4 aInst;      // world x, world z of the desk's front, tool, seed
attribute vec4 aInst2;     // mirror, what it keeps (bits), row (0 far .. 1 near)
attribute float aHot;
uniform vec2 uRes, uAB;
uniform float uFocal, uEye, uHorizon, uTime;
uniform vec4 uTray;        // tray centre x, z, half width, half depth
uniform vec3 uTwist;       // the far turn: most radians, and the distances it starts and ends
uniform vec2 uTwistR;      // and the radii round the vanishing point where it fades out
varying vec4 vUV, vMeta, vI;
varying vec3 vN, vW, vL;
varying float vMask;

float h1(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
float bit(float mask, float id){ return mod(floor(mask / exp2(id - 1.0)), 2.0); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

void main(){
  vec3 p = position, n = normal;
  float part = aMeta.x, id = aMeta.y, seed = aInst.w;
  bool gone = false;
  if (part > CUP - 0.5) gone = bit(aInst2.y, id) < 0.5;          // a prop this desk does not keep
  if (abs(part - SHEET) < 0.1){
    const float NL = ${TRAY.layers.toFixed(1)}, KEEP = 5.0;
    float c = fract(uTime / (18.0 + 12.0 * seed) + seed * 7.31);   // a tray fills in 18 to 30 s, then is filed
    float layers = KEEP + (NL - KEEP) * min(c / 0.94, 1.0);
    float a = clamp((layers - id) * 8.0, 0.0, 1.0);
    if (a <= 0.0) gone = true;
    // each desk's heap lies its own way
    float j = (h1(seed * 91.0 + id * 7.1) - 0.5) * 0.34 * (0.4 + id / NL);
    vec2 q = rot(j) * (p.xz - uTray.xy);
    n.xz = rot(j) * n.xz;
    // the newest sheet drops in and settles
    float e = 1.0 - a;
    p.y += e * e * 16.0;
    // filed: once the tray is full the top of the heap lifts away as one bundle
    float lift = smoothstep(0.945, 1.0, c) * step(KEEP, id);
    q *= 1.0 - lift * lift;
    q.y += lift * 18.0;
    p.y += lift * lift * 40.0;
    p.xz = q + uTray.xy;
  }
  float m = aInst2.x;
  vL = p;
  p.x *= m; n.x *= m;
  vec3 w = vec3(aInst.x + p.x, p.y, aInst.y + p.z);
  vW = w; vN = n;
  vec2 d = vec2(uFocal * w.x / w.z, uFocal * (uEye - w.y) / w.z);
  float a = uTwist.x * smoothstep(uTwist.y, uTwist.z, w.z) * (1.0 - smoothstep(uTwistR.x, uTwistR.y, length(d))), ca = cos(a), sa = sin(a);
  vec2 sp = vec2(uRes.x * 0.5 + ca * d.x - sa * d.y, uHorizon + sa * d.x + ca * d.y);
  vec2 ndc = vec2(sp.x / uRes.x * 2.0 - 1.0, 1.0 - sp.y / uRes.y * 2.0);
  gl_Position = gone ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(ndc * w.z, uAB.x * w.z - uAB.y, w.z);
  vUV = aUV; vMeta = aMeta; vI = vec4(aInst.z, seed, m, aHot); vMask = aInst2.y;
}`;
