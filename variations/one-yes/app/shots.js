// Camera shots, one per stage. A shot is where the camera stands and how far it looks down; p runs 0 to 1 over the
// stage as the page scrolls. shiftY moves the picture down the screen by that fraction of its height.
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

// the hero: low over the field, the horizon about two fifths down the picture (on a phone, just under the subhead, so
// no band of empty paper opens between the words and the tiles); scrolling dives into the tiles. lift (a fraction of the
// screen) carries the picture up with the page as the next section comes in.
export function fieldShot(p, aspect, lift = 0) {
  const e = ease(p);
  const wide = Math.min(1.25, Math.max(0, (1.6 - aspect) * 0.9));   // taller windows stand further back
  // as it rides up, the camera rises too, so the ground it uncovers is close-set tiles, not a few giant ones
  return { x: 0, y: lerp(4.3, 1.6, e) + wide * 0.8 + lift * (aspect < 1 ? 9 : 3), z: lerp(10.5, 6.5, e) + wide * 3.2, pitch: lerp(4.2, 5.2, e) + (aspect < 1 ? 7.2 : 0), yaw: 0, fov: 40, shiftY: -lift };
}

// the chain: above and in front of the block of thirty-five lanes. On a wide screen it stands far enough back that all of
// them fit the width with room under the spine for the lane names; on a phone it stands close, a few lanes wide, and
// the scroll walks it along the lanes.
export function chainShot(p, aspect) {
  const small = aspect < 1;
  const pitch = (small ? 56 : 50) + (small ? 0 : p * 3), tan = Math.tan((18 * Math.PI) / 180);
  const D = small ? 4.4 / (aspect * tan) : Math.min(135, Math.max(26, 18 / (Math.min(aspect, 1.6) * tan)));
  const r = (pitch * Math.PI) / 180;
  const x = small ? lerp(-CHAIN_WALK, CHAIN_WALK, ease(p)) : 0;
  return { x, y: D * Math.sin(r), z: (small ? CHAIN_Z : 1) + D * Math.cos(r), pitch, yaw: 0, fov: 36, shiftY: small ? 0.03 : -0.03 };   // on a phone the lanes run deep and fill the screen down to their names
}
export const CHAIN_Z = 4;       // on a phone the camera looks at the middle of a shallow strip of lanes
export const CHAIN_WALK = 9.4;   // how far along the lanes the phone's camera walks (lanes span about -12.6 to 12.6)

// the quilt: high above a field that has all gone to colour, drifting back and up as the page closes
export function quiltShot(p, aspect) {
  const back = aspect < 1 ? 10 : 0;
  const sway = 1.5 * Math.min(1, aspect / 1.6) ** 2;   // less on a squarer screen, where the asks sit closer to its edges
  return { x: aspect < 1 ? 0 : lerp(-sway, sway, p), y: lerp(16, 26, p) + back, z: lerp(10, 12, p) + back * 0.4, pitch: lerp(52, 60, p), yaw: 0, fov: 38, shiftY: aspect < 1 ? -0.14 : 0.1 };
}
