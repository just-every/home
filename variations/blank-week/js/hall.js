// The hall's one gentle twist: the far end turns about the hall's axis as it recedes, so the rows spiral very slightly
// into the vanishing point. The world shaders (home/glsl-common.js twistAt) read uTwist, in radians at the far end, and
// the streams of work (block-vert.js) read the same uniform, so everything in the hall turns together. Near field
// (the first 25 m of hall) is untouched.
export const TWIST_MAX_DEG = 18;
export const TWIST_MAX = TWIST_MAX_DEG * Math.PI / 180;
// the least scale the scene is drawn at (device px per CSS px)
export const SUPERSAMPLE = 1.5;
// how far the hall lightens with distance (the shared world's default is 0.5)
export const AERIAL = 0.3;
