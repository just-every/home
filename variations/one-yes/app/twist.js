// The gentle curve of the field toward its horizon and the way it bends down over it, once for the GPU and once for the CPU, so a touch, the ghost hand
// and anything placed by script land on the same tile the picture shows. The angle depends on a point's own
// (uncurved) depth, so the CPU inverts it by a few fixed-point steps.
import { TWIST, CURVE } from './config.js';

const { MAX, Z0, Z1 } = TWIST;
const { CX, CZ, D0, R } = CURVE;

export const TWIST_GLSL = /* glsl */`
uniform float uTwist;   // 1 on the field, 0 elsewhere
vec2 twistXZ(vec2 p) {
  float t = clamp((-p.y - ${Z0.toFixed(1)}) / ${(Z1 - Z0).toFixed(1)}, 0.0, 1.0);
  float a = uTwist * ${MAX.toFixed(5)} * t * t * (3.0 - 2.0 * t);
  vec2 q = p - vec2(0.0, -${Z0.toFixed(1)});
  float c = cos(a), s = sin(a);
  return vec2(q.x * c - q.y * s, q.x * s + q.y * c) + vec2(0.0, -${Z0.toFixed(1)});
}
// how far the ground has dropped away under a point of the picture (in picture coordinates, after the curve)
float dropAt(vec2 p) {
  float e = max(0.0, length(p - vec2(${CX.toFixed(1)}, ${CZ.toFixed(1)})) - ${D0.toFixed(1)});
  return uTwist * e * e * ${(1 / (2 * R)).toExponential(6)};
}`;

function angle(z) {
  const t = Math.min(1, Math.max(0, (-z - Z0) / (Z1 - Z0)));
  return MAX * t * t * (3 - 2 * t);
}

function rotate(x, z, a) {
  const qz = z + Z0, c = Math.cos(a), s = Math.sin(a);
  return { x: x * c - qz * s, z: x * s + qz * c - Z0 };
}

// how far the ground has dropped under a picture point
export function dropAt(x, z) {
  const e = Math.max(0, Math.hypot(x - CX, z - CZ) - D0);
  return (e * e) / (2 * R);
}

// field coordinates to where the picture draws them
export function twist(x, z) { return rotate(x, z, angle(z)); }

// where the picture shows a point back to field coordinates
export function untwist(x, z) {
  let p = { x, z };
  for (let i = 0; i < 4; i++) p = rotate(x, z, -angle(p.z));
  return p;
}
