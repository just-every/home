// Pointer and clicks: parallax, analytic desk picking on the drum (no per-instance raycast),
// pinging any desk, and dropping sheets into a tray. Approve and reject are real buttons (controls.js).
import * as THREE from 'three';
import { W, twistAt, districtOf, wrapS, sOf, phiOf } from './world.js';

export const JOBS = [
  ['invoices', 'refunds', 'card retries', 'plan changes'],
  ['reconcile', 'expenses', 'payroll check', 'month close'],
  ['uptime check', 'incident note', 'on-call', 'error triage'],
  ['shortlist', 'interviews', 'offers', 'onboarding'],
  ['reorders', 'shipping', 'stock count', 'suppliers'],
  ['next deal', 'quotes', 'contracts', 'newsletter'],
  ['decisions', 'wiki pages', 'issues', 'files'],
  ['rota', 'dispatch', 'visit notes', 'parts'],
  ['replies', 'returns', 'tickets', 'follow-ups'],
];

export function jobFor(col, row){
  const h = Math.abs(Math.sin(col * 12.9898 + row * 78.233) * 43758.5453) % 1;
  return JOBS[districtOf(col)][Math.floor(h * 4)];
}

// floor desks as boxes (top, front and sides), so a pointer over any visible face picks that desk.
// Mirrors deskVert: floor desks stand in the world frame, footprint DESK_FOOT x the desk box, height DESK_H.
const FOOT = [0.8 * 0.95, 0.85 * 0.65], DESK_H = 1.12;
const FLOOR_COLS = [];
for (let c = 0; c < W.COLS; c++){
  const s = wrapS(c * W.SPS);
  if (Math.abs(phiOf(s)) < 0.3) FLOOR_COLS.push(c);
}
// slab test, one axis at a time with no temporaries (this runs for every floor desk on every pointer frame)
let _t0 = 0, _t1 = 0;
function slab(o, d, lo, hi){
  if (Math.abs(d) < 1e-12) return o >= lo && o <= hi;
  let a = (lo - o) / d, b = (hi - o) / d;
  if (a > b){ const t = a; a = b; b = t; }
  if (a > _t0) _t0 = a;
  if (b < _t1) _t1 = b;
  return true;
}
function rayBox(o, d, lo, hi){
  _t0 = -Infinity; _t1 = Infinity;
  if (!slab(o.x, d.x, lo.x, hi.x) || !slab(o.y, d.y, lo.y, hi.y) || !slab(o.z, d.z, lo.z, hi.z)) return Infinity;
  const t0 = _t0, t1 = _t1;
  return t1 >= t0 && t1 > 0 ? Math.max(t0, 0) : Infinity;
}
const _lo = new THREE.Vector3(), _hi = new THREE.Vector3(), _P = new THREE.Vector3();
const _hitBox = { col: 0, row: 0, dist: 0 }, _hitSurf = { col: 0, row: 0, dist: 0 };   // reused: picking runs every pointer frame
function pickFloorBox(ray, twist){
  const o = ray.origin, d = ray.direction;
  if (d.z > -1e-4) return null;
  let best = Infinity, hit = null;
  for (let row = 0; row < 90; row++){
    const z = W.Z0 - row * W.SPZ;
    if (z > o.z + 2) continue;
    if ((o.z - z - 1.2) / -d.z > best) break;     // rows further than the best hit cannot win
    const own = row === 0;
    for (const col of FLOOR_COLS){
      const isOwn = own && col === 0;
      const s = wrapS(col * W.SPS) + twistAt(twist, z);
      if (Math.abs(phiOf(s)) > 1e-3) continue;      // twisted off the level floor: the surface pick handles it
      const x = s + W.SOFF;
      const hx = isOwn ? 0.95 * W.OWN : FOOT[0], hz = isOwn ? 0.65 * W.OWN : FOOT[1];
      const top = isOwn ? W.DESK_TOP * W.OWN : W.DESK_TOP * DESK_H;
      _lo.set(x - hx, -W.RW, z - hz); _hi.set(x + hx, -W.RW + top, z + hz);
      const t = rayBox(o, d, _lo, _hi);
      if (t < best){ best = t; hit = _hitBox; hit.col = col; hit.row = row; hit.dist = t; }
    }
  }
  return hit;
}

// ray against the drum's surface of desk tops (the stadium inset by the desk height), then snap to the grid cell
export function pickDesk(ray, twist){
  const box = pickFloorBox(ray, twist);
  if (box) return box;
  const T = W.DESK_TOP, r = W.RW - T;
  const o = ray.origin, d = ray.direction;
  let best = Infinity;
  const take = (t, ok) => { if (t > 1e-4 && t < best && ok(o.x + d.x * t)) best = t; };
  // floor and ceiling
  if (Math.abs(d.y) > 1e-9){
    take((-W.RW + T - o.y) / d.y, (x) => Math.abs(x) <= W.F);
    take((W.RW - T - o.y) / d.y, (x) => Math.abs(x) <= W.F);
  }
  // the two curved walls
  for (const sg of [-1, 1]){
    const ox = o.x - sg * W.F;
    const a = d.x * d.x + d.y * d.y;
    if (a < 1e-12) continue;
    const b = 2 * (ox * d.x + o.y * d.y), c = ox * ox + o.y * o.y - r * r;
    const disc = b * b - 4 * a * c;
    if (disc < 0) continue;
    for (const t of [(-b - Math.sqrt(disc)) / (2 * a), (-b + Math.sqrt(disc)) / (2 * a)]) take(t, (x) => sg * x > W.F);
  }
  if (!isFinite(best)) return null;
  const P = _P.copy(o).addScaledVector(d, best);
  const row = Math.round((W.Z0 - P.z) / W.SPZ);
  if (row < 0 || row >= W.ROWS) return null;
  const s = wrapS(sOf(P.x, P.y) - twistAt(twist, P.z));
  const colF = Math.round(s / W.SPS);
  const lx = s - colF * W.SPS;
  const lz = P.z - (W.Z0 - row * W.SPZ);
  if (Math.abs(lx) > 0.97 || Math.abs(lz) > 0.67) return null;
  const ph = Math.abs(phiOf(colF * W.SPS));
  if (ph >= 0.3 && ph < 0.58) return null;     // the bare band where the floor turns into the wall
  const col = ((colF % W.COLS) + W.COLS) % W.COLS;
  _hitSurf.col = col; _hitSurf.row = row; _hitSurf.dist = best;
  return _hitSurf;
}

export function setupInteraction({ canvas, camera, desk, shared, getTime }){
  const st = { px: 0, py: 0, tx: 0, ty: 0, mouse: new THREE.Vector2(), has: false, hover: null, overSheet: false, overTray: -1, pin: null };
  const ray = new THREE.Raycaster();
  const hits = [], vis = [];

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    st.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    st.tx = st.mouse.x; st.ty = st.mouse.y; st.has = true;
  });
  canvas.addEventListener('pointerleave', () => { st.has = false; st.tx = 0; st.ty = 0; });

  function probe(){
    ray.setFromCamera(st.mouse, camera);
    hits.length = 0;
    st.overSheet = desk.waiting.visible && ray.intersectObject(desk.waiting, false, hits).length > 0;
    st.overTray = -1;
    vis.length = 0;
    for (const t of desk.trays) if (t.visible && t.scale.y > 0.5) vis.push(t);
    hits.length = 0;
    if (vis.length && ray.intersectObjects(vis, false, hits).length) st.overTray = hits[0].object.userData.tray;
    st.hover = pickDesk(ray.ray, shared.uTwist.value);
  }

  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    st.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    probe();
    const time = getTime();
    if (st.overTray >= 0){ desk.burst(st.overTray, time); return; }
    if (st.hover){
      shared.uPing.value.set(st.hover.col, st.hover.row, time, 0);
      st.pin = { ...st.hover, until: time + 3 };
    }
  });

  return {
    st,
    update(dt, time){
      const k = 1 - Math.exp(-dt * 3);
      st.px += (st.tx - st.px) * k;
      st.py += (st.ty - st.py) * k;
      if (st.has) probe(); else { st.hover = null; st.overSheet = false; st.overTray = -1; }
      const h = st.hover;
      shared.uHover.value.set(h ? h.col : -9, h ? h.row : -9, h ? 1 : 0);
      canvas.style.cursor = st.overTray >= 0 ? 'pointer' : h ? 'crosshair' : 'default';
      if (st.pin && time > st.pin.until) st.pin = null;
    },
  };
}
