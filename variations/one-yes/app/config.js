// Shared numbers for the tile world: the tile, the fall, the paper. Units are world units; a tile is the
// size of a domino scaled up to a playing card.
export const PAPER = 0xf2ecdf;
export const PAPER_RGB = [0xf2 / 255, 0xec / 255, 0xdf / 255];
export const NAVY = '#14306a';
export const VERMILION = '#d34225';

// R: corner radius of the card; B: the rounded bevel along its edges (the face is printed inside the bevel)
export const TILE = { W: 0.8, H: 1.09, T: 0.076, R: 0.072, B: 0.012, GX: 1.8, GZ: 2.0 };

// the field curves very gently as it runs to the horizon: every tile beyond Z0 turns about the vertical through
// (0, -Z0) by up to MAX radians, fully at Z1 (world depth). The near field, the one you touch, stays straight.
export const TWIST = { MAX: (24 * Math.PI) / 180, Z0: 28, Z1: 230 };

// and it bends away over a horizon, like the edge of a small planet: beyond D0 (distance from the point the hero
// camera stands over) the ground drops by e^2 / 2R, so the far field resolves to a clean crest instead of a haze
export const CURVE = { CX: 0, CZ: 10, D0: 30, R: 3000 };

// how far toward paper the distance fades the field at most: far tiles are lighter but still drawn
export const FAR_FADE = 0.58;

// tiles nearer than this depth are drawn as rounded, bevelled cards; beyond it, where a corner is a pixel, as slabs
export const NEAR_Z = -62;

// seconds: how long a tile takes to fall, how long it lies before standing, how long it takes to stand
export const FALL = { dur: 0.34, rise: 0.95, endAngle: 1.45, dwell: 5.5, dwellSpread: 3.5 };

// atlas: 8 columns of faces, ten rows (five of tools at rest, five of the same tools finished)
export const ATLAS = { cols: 8, rows: 10, cw: 256, ch: 348, restRows: 5 };

export const NEVER = 1e9;   // a time that has not come: the tile stands

export const params = new URLSearchParams(location.search);
export const STILL = params.get('still') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const SMALL = matchMedia('(max-width: 760px)').matches;
