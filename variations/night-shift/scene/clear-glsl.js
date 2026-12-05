// The clearing behind the copy, shared by every stage that dims for it (inkfrag.js, post.js, lamps.js): how far a
// device-px point is from the copy's box r (x0, y0, x1, y1, y up), as a rounded rectangle 1.22 times the box plus a
// 12 px margin, so 1 is its edge. A superellipse (power 4) rather than an ellipse: the box's corners, where a line of
// copy ends, are as clear as its middle, and no ray or lamp reaches into them.
export const clearGlsl = /* glsl */ `
float copyDist(vec2 p, vec4 r){
  vec2 c = 0.5 * (r.xy + r.zw);
  vec2 hs = 0.5 * (r.zw - r.xy) * 1.22 + 12.0;
  vec2 q = abs(p - c) / max(hs, vec2(1.0));
  q *= q;
  return sqrt(sqrt(dot(q, q)));
}
// 1 inside the clearing, feathered to 0 over 'feather' px
float clearMask(vec2 p, vec4 r, float feather){
  vec2 hs = 0.5 * (r.zw - r.xy) * 1.22 + 12.0;
  return 1.0 - smoothstep(1.0, 1.0 + feather / max(min(hs.x, hs.y), 1.0), copyDist(p, r));
}
`;
