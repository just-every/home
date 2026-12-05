// The four policy trays on your desk: layout, geometry, and where a sheet lies in one.
// Local units are scaled by W.OWN in x and z, and by W.OWN x (how far the trays have risen) in y.
import { W } from './world.js';
import { builder, box, toGeometry } from './geometry.js';

const O = W.OWN;
// x of each tray's centre in desk units (x W.OWN = metres from the desk's centre). The trays stand a clear gap
// apart (not two walls touching), and behind the blotter pad, so the pad's rules never run under or over them.
export const TRAYS = [
  { key: 'own', label: 'On its own', short: 'Auto', x: -0.775, weight: 0.5 },
  { key: 'review', label: 'Review', short: 'Review', x: -0.415, weight: 0.3 },
  { key: 'ask', label: 'Ask me', short: 'Ask', x: -0.055, weight: 0.08 },
  { key: 'blocked', label: 'Blocked', short: 'Blocked', x: 0.305, weight: 0.12 },
];
export const ASK = 2;
export const TRAY_Z = -0.3833 * O;      // metres from the desk's centre

// half sizes in local units
const HX = 0.165, HZ = 0.22, WALL = 0.012, FLOOR = 0.012, RIM = 0.054;
// metres, at full height
export const TRAY = {
  innerX: (HX - WALL) * O, innerZ: (HZ - WALL) * O,
  floor: FLOOR * O, rim: RIM * O,
  backZ: TRAY_Z - HZ * O, frontZ: TRAY_Z + HZ * O,
};

// walls stand on the desk around a floor laid between them: no two faces share a plane
export function trayGeometry(){
  const g = builder();
  box(g, 0, FLOOR / 2, 0, HX - WALL, FLOOR / 2, HZ - WALL, ['ny']);
  box(g, -(HX - WALL / 2), RIM / 2, 0, WALL / 2, RIM / 2, HZ, ['ny']);
  box(g, HX - WALL / 2, RIM / 2, 0, WALL / 2, RIM / 2, HZ, ['ny']);
  box(g, 0, RIM / 2, HZ - WALL / 2, HX - WALL, RIM / 2, WALL / 2, ['ny']);
  box(g, 0, RIM / 2, -(HZ - WALL / 2), HX - WALL, RIM / 2, WALL / 2, ['ny']);
  return toGeometry(g);
}
