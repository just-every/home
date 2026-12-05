// The hall's twist, in one place: the far hall turns about its own axis by MAX radians, so the rows of desks, the lanes
// and the lamps spiral very gently into the vanishing point. It eases in (smoothstep) from D0 to D1 metres down the
// hall; everything nearer than D0 (all the visitor reads or touches) never moves. Shared by the GLSL (glsl-common.js
// twistAt) and the CPU mirror (world.js twistAt), so labels and hit tests stay on their desks.
export const TWIST = { MAX: 0.24, D0: 14, D1: 380 };
