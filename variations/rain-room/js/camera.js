// The room's one camera: a pinhole standing in the aisle at eye height, looking straight down the room, so verticals
// stay vertical and every row of desks shares one vanishing point. World units are desk units (a desk is 190 wide);
// x runs right, y up from the floor, z away from you. Screen pixels are CSS pixels, y down.
// Far off, the room turns a little: points beyond twist0 swing round the vanishing point, up to TWIST radians at
// twist1, so the rows run out to a point with a slight turn while the near desks stay straight. Only what lies near
// the point turns (within TWIST_R of the screen width), so the horizon out at the edges stays level. The desk and
// floor shaders do the same turn.
export const NEAR = 60, TWIST = 0.12, TWIST_R = [0.1, 0.26];
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function makeCamera(W, H, { horizon, eye, focal, far, twist0, twist1 }) {
  const A = (far + NEAR) / (far - NEAR), B = (2 * far * NEAR) / (far - NEAR);
  const twistAt = (z, r) => TWIST * smooth(twist0, twist1, z) * (1 - smooth(TWIST_R[0] * W, TWIST_R[1] * W, r));
  return {
    W, H, horizon, eye, focal, far, A, B, twist0, twist1, twistAt,
    // where a world point lands on the screen, and how many pixels one unit is there
    project(x, y, z) {
      const dx = (focal * x) / z, dy = (focal * (eye - y)) / z, a = twistAt(z, Math.hypot(dx, dy)), c = Math.cos(a), s = Math.sin(a);
      return { x: W / 2 + c * dx - s * dy, y: horizon + s * dx + c * dy, s: focal / z };
    },
    // the depth-buffer value of a point at distance z: the same mapping the desk and floor shaders use
    ndc(z) { return A - B / z; },
  };
}
