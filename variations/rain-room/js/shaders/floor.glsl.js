// The floor the desks stand on: one full-screen pass, each pixel turned back into a point on the floor through the
// room's camera. Ruled boards running down the room, a pale runner down the aisle with a double border, and under
// every desk a soft shadow, darkest under its legs. Far off it turns with the desks (the camera's twist, undone
// here a step at a time) and fades into the paper before the vanishing point.
export const FLOOR_VERT = /* glsl */`
void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const FLOOR_FRAG = /* glsl */`
precision highp float;
uniform vec2 uRes;
uniform float uDpr, uFocal, uEye, uHorizon, uAisle, uCell0, uPitch;   // uAisle: the runner's half width; uCell0: where the first desk's cell starts
uniform vec4 uRows;         // the first row's front, front-to-front gap, rows, desks a side
uniform vec3 uTwist;
uniform vec2 uTwistR;
uniform vec2 uFog;
uniform vec2 uDesk;         // half width, depth
uniform vec3 uPaper, uInk;

float rule(float dpx, float wpx){ return 1.0 - smoothstep(wpx * 0.5 - 0.5, wpx * 0.5 + 0.5, dpx); }
float sdBox(vec2 p, vec2 h){ vec2 d = abs(p) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }

void main(){
  vec2 fc = gl_FragCoord.xy / uDpr;
  // undo the far turn: its angle depends on the distance, found by a few damped steps (the radius it keeps)
  vec2 d0 = vec2(fc.x - uRes.x * 0.5, uRes.y - fc.y - uHorizon), d = d0;
  float fade = 1.0 - smoothstep(uTwistR.x, uTwistR.y, length(d0)), a = 0.0;
  for (int i = 0; i < 4; i++){
    float Zi = d.y > 0.5 ? uFocal * uEye / d.y : 1e6;
    a = mix(a, -uTwist.x * smoothstep(uTwist.y, uTwist.z, Zi) * fade, 0.6);
    d = vec2(cos(a) * d0.x - sin(a) * d0.y, sin(a) * d0.x + cos(a) * d0.y);
  }
  if (d.y <= 0.5 || d0.y <= 0.5) discard;
  float Z = uFocal * uEye / d.y, Z0 = uFocal * uEye / d0.y;
  float X = d.x * Z / uFocal;
  vec2 w = vec2(X, Z);
  vec2 fw = max(fwidth(w), vec2(1e-3));
  // (by the farther of the turned and unturned distances, so the floor is paper wherever the turn bends it)
  float fog = smoothstep(uFog.x * 0.6, uFog.y * 0.32, max(Z, Z0));
  float near = 1.0 - fog * (2.0 - fog);                                  // 1 close by, 0 far off
  vec3 col = uPaper;
  float ink = 0.0;

  // boards running down the room, joints staggered across them
  float board = uPitch / 6.0;
  float ax = abs(X);
  if (ax > uAisle){
    float bx = (ax - uAisle) / board;
    ink = max(ink, rule(abs(fract(bx + 0.5) - 0.5) * board / fw.x, 0.75) * 0.24 * smoothstep(5.0, 11.0, board / fw.x));
    float len = uPitch * 1.6, zz = Z / len + 0.37 * floor(bx);
    ink = max(ink, rule(abs(fract(zz + 0.5) - 0.5) * len / fw.y, 0.75) * 0.2 * smoothstep(4.0, 9.0, len / fw.y));
  } else {
    // the runner: a step lighter, a double border, a fine centre rule
    col = mix(col, vec3(0.975, 0.962, 0.925), 0.6 * near);
    float d = uAisle - ax;
    ink = max(ink, rule(d / fw.x, 1.0) * 0.55);
    ink = max(ink, rule(abs(d - 7.0) / fw.x, 0.7) * 0.3);
  }
  // a faint ground tone of ruled lines, so the floor reads as a surface
  float g = abs(fract(fc.y / 3.2) - 0.5) * 3.2;
  ink = max(ink, (1.0 - smoothstep(0.15, 0.75, g)) * 0.05 * (ax > uAisle ? 1.0 : 0.0));

  // shadows under the desks: find the row this point lies in, then the desk across it
  float sh = 0.0;
  float r = floor((Z - uRows.x + 40.0) / uRows.y);
  if (r >= 0.0 && r < uRows.z){
    float z0 = uRows.x + r * uRows.y;
    float j = clamp(floor((ax - uCell0) / uPitch), 0.0, uRows.w - 1.0);
    float cx = uCell0 + (j + 0.5) * uPitch;
    vec2 q = vec2(ax - cx, Z - (z0 + uDesk.y * 0.5));
    float d = sdBox(q, vec2(uDesk.x - 6.0, uDesk.y * 0.5 - 3.0));
    sh = max(sh, (1.0 - smoothstep(-14.0, 16.0, d)) * 0.5);
    // the legs stand on it: a tight dark ring at each
    vec2 lq = vec2(abs(q.x) - (uDesk.x - 10.0), abs(q.y) - (uDesk.y * 0.5 - 8.0));
    sh = max(sh, (1.0 - smoothstep(2.0, 9.0, length(lq))) * 0.7);
  }
  col = mix(col, mix(uPaper, uInk, 0.55), sh * near);
  col = mix(col, uInk, ink * near);
  gl_FragColor = vec4(col, 1.0);
}`;
