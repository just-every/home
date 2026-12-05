// The far end of the hall, for the world's fragment shader (inkfrag.js). Past a couple of hundred metres the desks are
// a few pixels across and the band culling (world.js) stops drawing them, so on their own they would end in a blank
// paper disc round the vanishing point. Instead everything settles into one plate there: each column of desks goes on
// as a ray in the pastel its freed desks take (graphite while rented: inkfrag.js tones the result after this), every
// desk melting into the ray it stands in, and the rays lightening slowly with distance until they meet in a point.
export const farGlsl = /* glsl */ `
vec3 farEnd(vec3 col, float dist, float dc, float clrAll, float small){
  float k = smoothstep(150.0, 460.0, dist);
  if (k <= 0.0) return col;
  // the column's ray, as wide as its desks, in the wash its mark gives them (colour-glsl.js; a mark drawn in greys
  // lends its district's ink, lifted to a pastel, as inkfrag.js does); their average where the columns crowd together
  float c = floor(dc + 0.5);
  vec4 w = uWash[int(markFor(c, 0.0))];
  vec3 di = DINK[int(districtOf(c))];
  vec3 pastel = w.w > 0.5 ? w.rgb : clamp(vec3(0.83) + (di - dot(di, vec3(0.299, 0.587, 0.114))) * 1.55, 0.0, 1.0);
  float fw = max(fwidth(dc), 1e-4);
  float ray = clamp((0.36 - abs(dc - c)) / fw + 0.5, 0.0, 1.0);
  float crowd = max(smoothstep(0.3, 0.9, fw), small);   // small: a desk only a pixel or two across (inkfrag.js)
  vec3 ink = mix(mix(uPaper, pastel, ray), mix(uPaper, uInk, 0.1), crowd);
  float s = 0.85 * (1.0 - smoothstep(500.0, 7000.0, dist)) * (1.0 - clrAll);
  return mix(col, mix(uPaper, ink, s), k);
}
`;
