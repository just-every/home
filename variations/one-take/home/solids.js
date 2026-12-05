// The solids the vertex stages stand in the hall, mirrored on the CPU (shaders.js deskFrame / deskVert / logoVert, the
// screens and trays on the floor desks (props.js),
// the two chains overhead and the floor lanes of sheets): the signed distance from a world point to the nearest one
// (negative inside). The track stands its supports only where they clear every desk, shelf, logo and lane, and the
// capture checks use it to prove that the camera and the track never pass through anything.
import { W, wrapS, phiOf, drumPoint, sOf, twistAt, TWIST_MAX } from './world.js';
import { PROPS } from './props.js';

const DESK_FOOT = [0.8, 0.85], DESK_H = 1.12, SHELF_FOOT = [0.6, 0.55], SHELF_LO = 0.28;
const CHAINS = [[16, 2.0], [30, 1.4]];   // lane, scale (glsl-common.js CHAIN_A, CHAIN_B; laneVert's chain sizes)
const SHEET_HW = W.SHEET_W / 2, SHEET_HD = W.SHEET_D / 2;

// signed distance to an axis box [lo, hi] in some local frame
function boxSd(x, y, z, x0, x1, y0, y1, z0, z1){
  const dx = Math.abs(x - 0.5 * (x0 + x1)) - 0.5 * (x1 - x0);
  const dy = Math.abs(y - 0.5 * (y0 + y1)) - 0.5 * (y1 - y0);
  const dz = Math.abs(z - 0.5 * (z0 + z1)) - 0.5 * (z1 - z0);
  const ox = Math.max(dx, 0), oy = Math.max(dy, 0), oz = Math.max(dz, 0);
  return Math.hypot(ox, oy, oz) + Math.min(Math.max(dx, dy, dz), 0);
}
const _C = { x: 0, y: 0, z: 0, set(x, y, z){ this.x = x; this.y = y; this.z = z; return this; } };

// desk (col, row) and the logo standing on it: signed distance from P, Infinity when it is not drawn
function deskSd(col, row, P){
  col = ((col % W.COLS) + W.COLS) % W.COLS;
  if (row < -W.BEHIND || row > W.ROWS) return Infinity;
  const zc = W.Z0 - row * W.SPZ, s0 = wrapS(col * W.SPS), sT = s0 + twistAt(TWIST_MAX, zc);
  const ph0 = Math.abs(phiOf(s0)), th = phiOf(sT);
  const k = ph0 >= 0.58 ? 1 : 0;
  if (!k && ph0 >= 0.3) return Infinity;                       // the bare band where the floor turns into the wall
  if (col === 0 && row < -0.5 && row > -3.5) return Infinity;   // your seat
  const sc = k ? (col % 2 === 0 ? 2 : 0) : 1;
  if (sc === 0) return Infinity;
  const own = col === 0 && row === 0;
  const al = k ? Math.PI * Math.sign(th) : th;
  const Tx = Math.cos(al), Ty = Math.sin(al), Ux = -Math.sin(al), Uy = Math.cos(al), Nx = -Math.sin(th), Ny = Math.cos(th);
  const foot = own ? [W.OWN, W.OWN] : k ? SHELF_FOOT : DESK_FOOT;
  const tn = Tx * Nx + Ty * Ny, un = Ux * Nx + Uy * Ny;
  const yLo = SHELF_LO * k * sc, yHi = (W.DESK_TOP + 0.3 * 1.3) * sc;
  const d = 0.95 * foot[0] * sc * Math.abs(tn) + Math.max(-un * yHi, -un * yLo) + un * yLo;
  drumPoint(sT, 0, zc, _C);
  const rx = P.x - (_C.x + Nx * d), ry = P.y - (_C.y + Ny * d), lz = P.z - zc;
  const lx = rx * Tx + ry * Ty, ly = rx * Ux + ry * Uy;
  const ys = own ? W.OWN : k ? 1 : DESK_H;
  const hx = 0.95 * foot[0] * sc, hz = 0.65 * foot[1] * sc;
  let sd = boxSd(lx, ly, lz, -hx, hx, (k ? SHELF_LO : 0) * sc, W.DESK_TOP * ys * sc, -hz, hz);
  if (!own && !k){
    // the screen (with its foot) and the tray of papers on a floor desk's top (props.js)
    const T = W.DESK_TOP, f0 = foot[0], f1 = foot[1], Ps = PROPS.screen, Pt = PROPS.tray;
    sd = Math.min(sd, boxSd(lx, ly, lz, (Ps.x - Ps.hw) * f0, (Ps.x + Ps.hw) * f0, T * DESK_H, (T + Ps.y0 + Ps.h) * DESK_H, (Ps.z - 0.08) * f1, (Ps.z + Ps.d) * f1));
    sd = Math.min(sd, boxSd(lx, ly, lz, (Pt.x - Pt.hw) * f0, (Pt.x + Pt.hw) * f0, T * DESK_H, (T + 0.052) * DESK_H, (Pt.z - Pt.hd) * f1, (Pt.z + Pt.hd) * f1));
  }
  if (!own){
    const S = k ? 0.44 : 0.36, yb = W.DESK_TOP * (k ? 1 : DESK_H);
    const ax = k ? 0 : 0.6 * foot[0], az = k ? -0.05 : -0.32 * foot[1];
    sd = Math.min(sd, boxSd(lx, ly, lz, (ax - 0.5 * S) * sc, (ax + 0.5 * S) * sc, yb * sc, (yb + 0.06 + S) * sc, (az - 0.03) * sc, (az + 0.03) * sc));
  }
  return sd;
}

// a lane's sheets (or a chain's hanging cards) at P's axial position: a slab along the lane
function laneSd(lane, h, hw, hh, P){
  const sL = wrapS(lane * W.SPS) + twistAt(TWIST_MAX, P.z), th = phiOf(sL);
  const Tx = Math.cos(th), Ty = Math.sin(th), Ux = -Math.sin(th), Uy = Math.cos(th);
  drumPoint(sL, h, P.z, _C);
  const rx = P.x - (_C.x + Tx * W.LANE_X), ry = P.y - (_C.y + Ty * W.LANE_X);
  const t = Math.abs(rx * Tx + ry * Ty) - hw, u = Math.abs(rx * Ux + ry * Uy) - hh;
  return Math.hypot(Math.max(t, 0), Math.max(u, 0)) + Math.min(Math.max(t, u), 0);
}

// the signed distance from world point P to the nearest solid; lanes: false leaves the lanes' sheets out
export function clearance(P, lanes = true){
  const s = wrapS(sOf(P.x, P.y) - twistAt(TWIST_MAX, P.z));
  const c0 = Math.round(s / W.SPS), r0 = Math.round((W.Z0 - P.z) / W.SPZ);
  let best = Infinity;
  for (let c = c0 - 2; c <= c0 + 2; c++){
    for (let r = r0 - 1; r <= r0 + 1; r++) best = Math.min(best, deskSd(c, r, P));
    // the floor lanes carry sheets (only on the level floor: laneVert floorLane); yours climbs onto your desk past z0
    const ci = ((c % W.COLS) + W.COLS) % W.COLS;
    if (lanes && (ci !== 0 || P.z > W.Z0 + 3) && Math.abs(phiOf(wrapS(ci * W.SPS))) < 0.02) best = Math.min(best, laneSd(ci, W.LANE_H, SHEET_HW, 0.06, P));
  }
  for (const [lane, k] of CHAINS) best = Math.min(best, laneSd(lane, W.LANE_H + 2, SHEET_HW * k, SHEET_HD * k, P));
  return best;
}
