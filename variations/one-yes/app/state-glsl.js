// The lean of a tile at a moment, in GLSL, shared by the tile and its shadow: 0 upright, 1.36 lying (a little off
// flat, as dominoes rest on one another). Three things move a tile: its own knock (iT: fall begins, stand begins),
// and the scroll's wipe (a front that has passed the tile). The fall is a push, gravity, a landing and a small bounce.
import { FALL } from './config.js';

export const STATE_GLSL = /* glsl */`
attribute vec4 iPS;       // x, z, scale, tool
attribute vec2 iT;        // when the fall begins, when standing begins
attribute vec2 iSD;       // yaw, seed
uniform float uTime;
uniform float uWipe;      // distance the scroll's front has reached (very negative: none)
uniform vec2 uWipeO;
const float AE = ${FALL.endAngle.toFixed(3)};
const float FD = ${FALL.dur.toFixed(3)};
const float RD = ${FALL.rise.toFixed(3)};

float fallAngle(float p) {
  if (p <= 0.0) return 0.0;
  if (p < 1.0) return AE * pow(p, 2.1);
  float q = p - 1.0;
  return AE - 0.2 * exp(-q * 7.0) * abs(sin(q * 12.0));
}
float easeInOut(float r) { return r < 0.5 ? 4.0 * r * r * r : 1.0 - pow(-2.0 * r + 2.0, 3.0) / 2.0; }

float leanOf() {
  float a = 0.0;
  if (uTime >= iT.x) {
    if (uTime < iT.y) a = fallAngle((uTime - iT.x) / FD);
    else if (uTime < iT.y + RD) a = AE * (1.0 - easeInOut((uTime - iT.y) / RD));
  }
  float d = length(iPS.xy - uWipeO);
  return max(a, fallAngle((uWipe - d) / (iPS.z * 2.6)));
}
`;
