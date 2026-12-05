// Fixed numbers of the rain room. Pixels are CSS pixels, y runs down the screen.
export const SLANT = innerWidth < 760 ? 0.05 : 0.09;   // sideways travel per unit of fall: the rain leans a little (less on a phone, so no edge is left bare)
export const CIRCLES = 6;            // dry circles the flow can hold at once: 0 follows you, 1-4 are planted, 5 is the roof

// One desk, in desk units (desk-model.js builds it; a desk is drawn as the one left of the aisle, +x toward the aisle)
export const DESK = { w: 190, d: 96, h: 76, top: 6, pitch: 209 };
export const TRAY = { x: 10, z0: 18, z1: 82, w: 108, h: 18, layers: 16, sheet: 2.2 };

// The camera: the horizon as a share of the screen height, where the near row's feet stand, and the lens (focal
// length as a share of the screen width: smaller is wider, and shows more of each desk's top and side)
export const VIEW = innerWidth < 760
  ? { horizon: 0.705, base: 0.958, focal: 0.95 }
  : { horizon: 0.672, base: 0.962, focal: 0.6 };

const params = new URLSearchParams(location.search);
export const STILL = params.has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;

// how many slips: one per ~150 square pixels (55 on a phone): fewer, larger sheets
export function slipSide(w, h) {
  const forced = Number(params.get('n'));
  if (forced > 0) return forced;
  return Math.max(64, Math.min(150, Math.round(Math.sqrt((w * h) / (w < 760 ? 55 : 150)))));
}
