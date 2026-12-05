// What stands on a desk's top, in the desk's own frame before it is scaled (x across, z toward the aisle, y up from
// the top): a screen facing the aisle at the back left, and a tray of papers at the front left (the tool's mark
// stands at the back right, where the lamp was). world.js builds them, deskVert shows them on floor desks near the
// eye, inkfrag.js shades them, solids.js keeps the track and the camera clear of them.
export const PROPS = {
  screen: { x: -0.2, z: -0.36, y0: 0.11, h: 0.2, hw: 0.25, d: 0.016 },
  tray: { x: -0.47, z: 0.24, hw: 0.17, hd: 0.13 },
};
