export const contours = /* glsl */ `
// A single scalar field runs through the desks and drum. A broad, shallow mound
// bends the foreground ridges around the desk's front corner: shallow enough that the field's slope never
// turns over, so the ridges bend but never close into rings on your desk's top.
float contourPhase(vec3 world){
  vec3 p = world - vec3(6.3, -10.596, -4.2);
  vec2 q = p.xz + vec2(0.62, 0.56) * sin(vec2(
    dot(p, vec3(0.78, 0.44, 0.57)),
    dot(p, vec3(-0.62, 0.57, 0.71))
  ));
  vec2 h = (q - vec2(0.90, 1.50)) * vec2(0.93, 1.03);
  float dome = 0.42 * exp(-dot(h, h));
  return (dot(q, vec2(0.48, 0.73)) + 0.61 * p.y + dome) / 0.012;
}

float contourWeight(float tone){
  float shade = 1.0 - clamp(tone, 0.0, 1.0);
  return shade * (0.21 + 0.42 * shade);
}

float contourIntegral(float phase, float weight){
  return floor(phase) * weight + min(fract(phase), weight);
}

float contourStripe(float phase, float weight, float footprint){
  float left = phase + 0.5 * (weight - footprint);
  return (contourIntegral(left + footprint, weight) - contourIntegral(left, weight)) / footprint;
}

float contourInk(vec3 world, float tone, float pitch){
  float phase = contourPhase(world);
  vec2 gradient = abs(vec2(dFdx(phase), dFdy(phase)));
  float rate = length(gradient);
  float footprint = gradient.x + gradient.y;
  // The innermost turns at a hill's peak print lightly as the field levels off.
  float mean = contourWeight(tone);
  float weight = mean * mix(0.14, 1.0, smoothstep(0.02, 0.12, rate));
  float alignment = min(gradient.x, gradient.y) / max(max(gradient.x, gradient.y), 1e-6);
  float filterScale = mix(2.1, 1.5, smoothstep(0.06, 0.3, alignment));
  float level = log2(max(1.0, rate * pitch * mix(0.82, 1.06, tone)));
  float octave = floor(level);
  float thinning = smoothstep(0.0, 1.0, level - octave);
  // Reduce density by thinning every other ridge and passing its weight to its
  // neighbour. All octaves share the same contour levels and box filter.
  float scale = exp2(-octave - 1.0);
  float u = phase * scale;
  float width = max(0.002, filterScale * footprint * scale);
  float ink = contourStripe(u, weight * (0.5 + 0.5 * thinning), width)
            + contourStripe(u + 0.5, weight * (0.5 - 0.5 * thinning), width);
  // Very widely spaced ridges near the crest lose contrast as well as width.
  ink = mix(0.35 * mean, ink, smoothstep(0.052, 0.145, rate));
  // At grazing incidence the warp can outrun the pixel sampling even while
  // the contour derivative is small. Fade to the same tone from the world footprint.
  vec3 dx = dFdx(world), dy = dFdy(world);
  float unresolved = smoothstep(0.09, 1.0, max(dot(dx, dx), dot(dy, dy)));
  return mix(ink, mean, unresolved);
}
`;
