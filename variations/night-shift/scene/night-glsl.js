import { clearGlsl } from './clear-glsl.js';

// Night: where the page has turned from paper to ink. One field shared by every stage (the world, the post pass and
// the lamps): a night amount outside a circle and another inside it, the circle centred on the vanishing point
// and growing with scroll (clock.js), so dusk and dawn both sweep out from the far end of the hall.
export const NIGHT = {
  paper: [0.055, 0.094, 0.196],    // deep navy ink: the night paper
  ink: [0.97, 0.9, 0.76],          // warm cream: the night's drawn line
  sheet: [0.5, 0.42, 0.32],        // a lane sheet at night: lit paper
  haze: [1.0, 0.72, 0.42],         // the warm glow over the far end of the hall
};
const v3 = (a) => `vec3(${a.map((x) => x.toFixed(3)).join(', ')})`;
export const nightGlsl = /* glsl */ `
uniform vec2 uWipeC;     // the sweep's centre, device px
uniform float uWipeR;    // its radius, device px (< 0: no sweep, night is uNightAB.x everywhere)
uniform vec2 uNightAB;   // night outside the sweep, night inside it
uniform float uOwnLamp;  // your lamp: 1 on, 0 out
uniform float uSkyPh;    // the hero's open sky: nothing is drawn up the walls past this angle (4 = all of it)
uniform vec2 uWallNear;  // wall desks left out (wallNearK): nearer the eye than x m, and (on the tiers up to y radians round) seen squarely onto their tops
uniform vec4 uClearRect;  // the copy's box, device px (y up) (clear-glsl.js): every stage clears behind it
uniform float uClearAmt;
uniform float uHold;      // >= 0 while a sweep passes the wall's copy: its box holds its side and turns as a unit (0..1)
uniform vec4 uHoldRect;   // that box (the clock and every line's place), device px, y up
${clearGlsl}
uniform vec2 uOff;       // the lights switch (lights.js): (front m from your desk, mode) 0 all on, 1 going out, 2 coming back
const vec3 N_PAPER = ${v3(NIGHT.paper)};
const vec3 N_INK = ${v3(NIGHT.ink)};
const vec3 N_SHEET = ${v3(NIGHT.sheet)};
const vec3 N_HAZE = ${v3(NIGHT.haze)};
// the front's unevenness: none while the sweep is small (it opens as a clean circle of ink), a gentle wave once it is
// wide, like dusk running over a city
float wipeRag(float a){
  return smoothstep(0.12, 0.6, uWipeR / max(uRes.y, 1.0)) * (0.022 * sin(a * 5.0 + 0.6) + 0.012 * sin(a * 11.0 - 1.3));
}
float lampsOnAt(float dm){
  if (uOff.y < 0.5) return 1.0;
  if (uOff.y < 1.5) return smoothstep(uOff.x - 2.0, uOff.x + 6.0, dm);
  return 1.0 - smoothstep(uOff.x - 6.0, uOff.x + 2.0, dm);
}
// the sweep's leading edge: a thin seam of warm light where the paper is turning (0 with no sweep)
// the copy's box while a sweep passes it (uHold >= 0): 1 inside, so no edge of the sweep ever crosses a line of copy
float holdMask(vec2 fc){ return uHold < 0.0 ? 0.0 : clearMask(fc, uHoldRect, 50.0); }
float wipeSeam(vec2 fc){
  if (uWipeR < 0.0) return 0.0;
  vec2 d = fc - uWipeC;
  float a = atan(d.y, d.x);
  float rag = uWipeR * wipeRag(a);
  float x = (length(d) - uWipeR - rag) / (0.008 * uWipeR + 3.0);
  return exp(-x * x) * smoothstep(0.0, 80.0, uWipeR) * (1.0 - holdMask(fc));
}
float nightAt(vec2 fc){
  if (uWipeR < 0.0) return uNightAB.x;
  vec2 d = fc - uWipeC;
  float a = atan(d.y, d.x);
  // a soft, slightly uneven front, like dusk running over a city rather than a drawn circle
  float rag = uWipeR * wipeRag(a);
  float e = 0.02 * uWipeR + 2.5;
  float inside = 1.0 - smoothstep(-e, e, length(d) - uWipeR - rag);
  inside = mix(inside, uHold, holdMask(fc));
  return mix(uNightAB.x, uNightAB.y, inside);
}
`;
