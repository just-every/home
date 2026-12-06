// The ring: the hall is one tube among thirty-five lanes of tubes, laid out flat as a city and wrapped round a ring
// whose axis runs along x. Flat coordinates: x across the lanes, y up, z along the lanes (arc length at the ground).
// The giant desk the ring stands on is your desk, drawn at K times the size.
import * as THREE from 'three';

const R = 4000;
const LANES = 35, SEGS = 24;
export const RING = {
  R,
  G: -12.6,                         // the ground: the outside of the hall's floor
  LANES, LANE_P: 70, LANE_K: 17,    // lane K (x = 0) is Nectar's, the hall the page opens in
  SEGS, SEG: (2 * Math.PI * R) / SEGS,
  TUBE_L: 900, MOUTH: 30,           // the hall's mouth is at z = 30; its far end 900 m on
  HALL_END: 30 - 900,
  THICK: 80,                        // the band's paper thickness
  HALF: 17 * 70 + 35 + 300,         // half the band's width
  TUBE_R: 12.6, TUBE_F: 13,         // a tube's outer cross-section: a stadium, flat 2F wide, ends of radius TUBE_R
  K: 7000,                          // the giant desk: your desk at this scale
};
RING.BOTTOM = RING.G - RING.THICK;  // the desk's top: where the ring's outside touches it
RING.AXIS_Y = RING.G + R;

// flat -> world (mirrors ringWrap in glsl-common.js)
export function wrap(p, out = new THREE.Vector3()){
  const th = p.z / R, r = R - (p.y - RING.G);
  return out.set(p.x, RING.G + R - r * Math.cos(th), r * Math.sin(th));
}
