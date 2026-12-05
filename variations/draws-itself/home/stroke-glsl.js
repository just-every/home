// Every line in the hall is one instance of a four-vertex quad. The vertex stage reads its desk's build progress
// from the state texture, grows the segment from its first point toward its second at constant on-screen speed (the
// moving end is the nib), and widens it to a fixed pixel width. The fragment stage anti-aliases it and paints the wet
// head vermilion while it is still being drawn.
export const STATE_W = 128;

const common = /* glsl */ `
precision highp float;
precision highp sampler2D;
uniform sampler2D uState;
uniform vec2 uRes;
uniform float uHorizonY;
uniform float uFade;
uniform float uNear, uFall;
uniform float uFrameK;        // the chips' frames: shown over the hero, gone in the never-stops view
uniform vec2 uFar;            // the reach over which the hall's desks hand over to the far field (farfield.js)
`;

export const strokeVert = common + /* glsl */ `
attribute vec4 aA;   // first point, slot
attribute vec4 aB;   // second point, kind
attribute vec2 aS;   // progress window
varying vec4 vQ;     // side px, along px (from the head), half width; all times w (screen-linear trick)
varying vec4 vInfo;  // kind, fade, growing, wet
varying float vCol;  // colour amount of the desk

float widthOf(float kind, float dist, float wet){
  float k = clamp(16.0 / dist, 0.4, 1.8);
  if (kind < 0.5) return (1.05 + 0.75 * wet) * k + 0.35;     // ink
  if (kind < 1.5) return 0.55 * k + 0.45;                    // construction
  if (kind < 2.5) return (0.55 + 0.35 * wet) * k + 0.2;      // hatching
  if (kind < 3.5) return 1.7;                                // the horizon
  return 1.3 * k + 0.9;                                      // vermilion trail and frames
}

void main(){
  int slot = int(aA.w + 0.5);
  vec4 st = texelFetch(uState, ivec2(slot % ${STATE_W}, slot / ${STATE_W}), 0);
  float kind = aB.w;
  float f = clamp((st.x - aS.x) / max(aS.y - aS.x, 1e-5), 0.0, 1.0);
  vQ = vec4(0.0); vInfo = vec4(0.0); vCol = 0.0;
  if (f <= 0.0){ gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  vec4 ca, cb;
  if (kind > 2.5 && kind < 3.5){
    ca = vec4(aA.x, uHorizonY, 0.999, 1.0);
    cb = vec4(aB.x, uHorizonY, 0.999, 1.0);
  } else {
    ca = projectionMatrix * viewMatrix * vec4(aA.xyz, 1.0);
    cb = projectionMatrix * viewMatrix * vec4(aB.xyz, 1.0);
  }
  const float NEAR = 0.3;
  if (ca.w < NEAR && cb.w < NEAR){ gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  if (ca.w < NEAR) ca = mix(ca, cb, (NEAR - ca.w) / (cb.w - ca.w));
  else if (cb.w < NEAR) cb = mix(cb, ca, (NEAR - cb.w) / (ca.w - cb.w));
  // the clip-space parameter that puts the head a fraction f of the way along the line on screen
  float g = f * ca.w / ((1.0 - f) * cb.w + f * ca.w);
  vec4 ce = mix(ca, cb, g);
  vec2 sa = ca.xy / ca.w * uRes * 0.5, se = ce.xy / ce.w * uRes * 0.5;
  vec2 d = se - sa;
  float L = length(d);
  vec2 dir = L > 1e-4 ? d / L : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  bool head = position.x > 0.5;
  vec4 c = head ? ce : ca;
  float growing = f < 1.0 ? 1.0 : 0.0;
  float hw = 0.5 * widthOf(kind, c.w, st.z);
  float ext = hw + 1.0 + 2.2 * growing;
  vec2 off = nrm * position.y * ext + dir * (head ? ext : -ext);
  c.xy += off / (uRes * 0.5) * c.w;
  gl_Position = c;
  float along = head ? -ext : L + ext;
  vQ = vec4(position.y * ext * c.w, along * c.w, hw * c.w, c.w);
  // aerial fade: a desk's lines thin out into the paper toward the horizon (the near desks stay full ink, the
  // distant ones become light construction), the long construction fans fade over a longer reach
  float fade = kind > 2.5 && kind < 3.5 ? 1.0 : (kind > 0.5 && kind < 1.5) ? exp(-c.w / uFade) : 0.12 + 0.88 * exp(-max(c.w - uNear, 0.0) / uFall);
  // far off, a desk's lines give way to the far field, which carries the hall on to the horizon
  if (kind < 0.5 || (kind > 1.5 && kind < 2.5)) fade *= 1.0 - smoothstep(uFar.x, uFar.y, length(aA.xz - cameraPosition.xz));
  vInfo = vec4(kind, fade, growing, st.z);
  vCol = st.y;
}
`;

export const strokeFrag = common + /* glsl */ `
uniform vec3 uInk, uHatch, uGuide, uVerm;
varying vec4 vQ;
varying vec4 vInfo;
varying float vCol;
void main(){
  vec3 q = vQ.xyz / vQ.w;
  float hw = q.z, along = q.y, side = abs(q.x);
  float kind = vInfo.x;
  float thin = min(hw * 2.0, 1.0);                 // a line under a pixel wide is drawn lighter, not thinner
  float hwc = max(hw, 0.5);
  float a = clamp(hwc + 0.5 - side, 0.0, 1.0) * thin;
  // the head: a rounded cap, so a growing line ends in a point of ink
  if (along < 0.0) a = clamp(hwc + 0.5 - length(vec2(side, along)), 0.0, 1.0) * thin;
  vec3 col;
  float alpha = 1.0, nib = 0.0;
  if (kind < 0.5){ col = mix(mix(uGuide * 0.82, uInk, smoothstep(0.2, 0.8, vInfo.y)), uVerm, vInfo.w * 0.8); }
  else if (kind < 1.5){ col = uGuide; alpha = 0.5; }
  else if (kind < 2.5){ col = mix(uHatch, uVerm, vInfo.w * 0.7); alpha = 0.78 - 0.25 * vCol + 0.2 * vInfo.w; }
  else { col = uVerm; }
  // wet ink at the head of a line being drawn: vermilion fading back to ink over the last 22 px, and a nib point
  if (vInfo.z > 0.5){
    float k = 1.0 - smoothstep(0.0, 16.0, along);
    col = mix(col, uVerm, k);
    alpha = mix(alpha, 1.0, k);
    nib = clamp(hwc + 0.4 + 1.2 * vInfo.y - length(vec2(side, along)), 0.0, 1.0);
    a = max(a, nib);
    col = mix(col, uVerm, nib);
  }
  if (kind > 3.5) a *= uFrameK;
  a *= alpha * vInfo.y;
  // in the never-stops view a nib at work stays vermilion however far off it is, so the drawing is seen going on
  a = max(a, nib * 0.9 * (1.0 - uFrameK) * (1.0 - step(2.5, kind)));
  if (a < 0.004) discard;
  gl_FragColor = vec4(col, a);
}
`;
