// Where every pop-up stands on its panel (nx across from the left, nz from the back, both 0..1). Desks stand in rows
// that re-space themselves when a crease moves: a wider panel takes more desks, a narrower one folds some away.
import { GRID, isDistrict, tone, DISTRICT_NAMES, XS0, ZS0, PW, PH, ROOT } from './layout.js';
import * as K from './parts.js';

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

const BLUE = '#d3def0', LILAC = '#e0d9f0', BUTTER = '#f3e5b8', MINT = '#cfe6da';

// each entry: [kind, nx, nz, extra]; rows: [nz, from, to]
const PLANS = {
  Support: { rows: [[0.42, 0.08, 0.92], [0.62, 0.08, 0.92], [0.82, 0.08, 0.92]], items: [['tree', 0.05, 0.3], ['tree', 0.96, 0.95]] },
  Sales: { rows: [[0.45, 0.06, 0.68], [0.7, 0.06, 0.68]], items: [['tower', 0.85, 0.55, [0.2, 0.18, 0.6], LILAC], ['tree', 0.86, 0.92]] },
  Billing: { rows: [[0.45, 0.36, 0.95], [0.7, 0.36, 0.95]], items: [['vault', 0.17, 0.52], ['tree', 0.1, 0.88], ['tree', 0.25, 0.9]] },
  Books: { rows: [[0.8, 0.08, 0.92]], items: [['rack', 0.2, 0.42], ['rack', 0.5, 0.42], ['rack', 0.8, 0.42]] },
  // the two tallest towers stand at the outer ends of the middle row, framing the plan without reaching the screen's edge
  Hiring: { rows: [[0.45, 0.44, 0.95], [0.72, 0.44, 0.95]], items: [['tower', 0.14, 0.6, [0.22, 0.2, 1.2], LILAC], ['booth', 0.26, 0.46], ['booth', 0.26, 0.76], ['tree', 0.06, 0.94]] },
  Status: { rows: [[0.62, 0.06, 0.8], [0.84, 0.06, 0.8]], items: [['board', 0.45, 0.36], ['tower', 0.86, 0.6, [0.2, 0.2, 1.05], BLUE]] },
  Orders: { rows: [], items: [['rack', 0.22, 0.42], ['rack', 0.56, 0.42], ['crates', 0.86, 0.46], ['van', 0.34, 0.7], ['crates', 0.72, 0.8]] },
  Team: { rows: [[0.58, 0.06, 0.94], [0.8, 0.06, 0.94]], items: [['grid', 0.74, 0.36], ['tree', 0.12, 0.34]] },
  'Field service': { rows: [[0.48, 0.52, 0.95], [0.76, 0.52, 0.95]], items: [['van', 0.26, 0.42], ['van', 0.26, 0.66], ['tree', 0.5, 0.3]] },
  // (the HQ stands a little right of centre, so its flag never crosses the name on Sales' card behind it)
  hq: { rows: [], items: [['hq', 0.57, 0.5], ['tower', 0.1, 0.24, [0.15, 0.15, 0.62], BLUE], ['tower', 0.9, 0.26, [0.15, 0.15, 0.54], BUTTER], ['tree', 0.12, 0.84, 1.2], ['tree', 0.88, 0.84, 1.2], ['tree', 0.3, 0.9], ['tree', 0.7, 0.9]] },
  skyline: { rows: [], items: [
    // kept below the department cards behind them, so Billing's card reads over the roofs
    ['tower', 0.26, 0.32, [0.24, 0.22, 0.5], BLUE], ['tower', 0.52, 0.26, [0.22, 0.2, 0.58], LILAC], ['tower', 0.8, 0.4, [0.22, 0.2, 0.52], BUTTER],
    ['tower', 0.1, 0.6, [0.16, 0.16, 0.4], MINT], ['tower', 0.4, 0.66, [0.26, 0.22, 0.36], K.PAPER], ['tower', 0.92, 0.72, [0.16, 0.16, 0.4], LILAC],
    ['tower', 0.66, 0.8, [0.18, 0.18, 0.3], MINT], ['tree', 0.2, 0.92], ['tree', 0.5, 0.94]] },
  you: { rows: [], items: [['bigdesk', 0.3, 0.42], ['tree', 0.07, 0.2], ['tree', 0.12, 0.9]] },
};

function partsOf(kind, tone, extra, rnd, accent) {
  switch (kind) {
    case 'tree': return K.tree(rnd() > 0.5 ? K.LEAF : K.LEAF2, extra || 1);
    case 'tower': return K.tower(extra[0], extra[1], extra[2], accent || tone);
    case 'vault': return K.vault(tone);
    case 'rack': return K.rack(tone, rnd);
    case 'booth': return K.booth(tone);
    case 'board': return K.board(tone, false);
    case 'grid': return K.board(tone, true);
    case 'crates': return K.crates(rnd);
    case 'van': return K.van(tone);
    case 'hq': return K.hq(1.35);
    case 'bigdesk': return K.bigDesk();
    default: return K.desk(tone);
  }
}

// lite: fewer desks a row (phones)
export function layoutCity(lite) {
  const items = [], rnd = rng(7);
  const rootC = [XS0[ROOT.c] + PW / 2, ZS0[ROOT.r] + PH / 2];
  GRID.forEach((row, r) => row.forEach((name, c) => {
    const plan = PLANS[name];
    const d = isDistrict(name);
    const tint = d ? tone(name, 0) : K.PAPER;
    const lid = d ? DISTRICT_NAMES.indexOf(name) : -1;
    const cx = XS0[c] + PW / 2, cz = ZS0[r] + PH / 2;
    const delay = Math.hypot(cx - rootC[0], cz - rootC[1]) * 0.035;
    for (const [kind, nx, nz, extra, accent] of plan.items) {
      // the towers and the HQ come up last, and overshoot the most
      const tall = kind === 'tower' || kind === 'hq';
      const late = kind === 'tower' ? 0.09 : kind === 'hq' ? 0.05 : 0;
      items.push({ c, r, nx, nz, yaw: 0, lid, tall, delay: delay + nz * 0.02 + late, parts: partsOf(kind, tint, extra, rnd, accent) });
    }
    plan.rows.forEach(([nz, from, to]) => {
      const max = lite ? 4 : 6;
      for (let k = 0; k < max; k++) {
        items.push({ c, r, nx: 0, nz, yaw: 0, lid, delay: delay + nz * 0.02 + k * 0.004,
          row: { from, to, k, max, pitch: 0.215 }, parts: K.desk(tint) });
      }
    });
  }));
  return items;
}
