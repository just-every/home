// The clearing behind the words: a soft-edged rectangle of screen (device px, y from the bottom) inside which the scene
// gives way to bare paper. main.js keeps uClearRect on the active headline and uClearAmt on how visible it is.
export const clearGlsl = /* glsl */ `
uniform vec4 uClearRect;
uniform float uClearAmt;
uniform float uClearFeather;
uniform float uClearRadius;   // the rectangle's corner radius, device px: a long soft corner keeps the clearing off what sits beside it
float rectClear(vec2 p){
  vec2 c = 0.5 * (uClearRect.xy + uClearRect.zw), h = 0.5 * (uClearRect.zw - uClearRect.xy);
  float r = min(uClearRadius, min(h.x, h.y));
  vec2 q = abs(p - c) - h + r;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  return uClearAmt * (1.0 - smoothstep(0.0, uClearFeather, d));
}
`;
