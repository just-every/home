// Your desk: the one waiting sheet (vermilion tab + signature line), the four policy trays, sheets dropping into
// trays, and the decision cycle (approve / reject) that holds or releases the lane over your desk.
// The waiting sheet is always one sheet of paper: it comes off the end of the lane, lies on your desk, hops into
// the ask-me tray in the policy beat, and on reject rides back up the lane and becomes a lane sheet again.
import * as THREE from 'three';
import { W, inkMaterial, objVert } from './world.js';
import { builder, sheet, toGeometry } from './geometry.js';
import { TRAYS, ASK, TRAY_Z, TRAY, trayGeometry } from './trays.js';
import { buildDrops } from './drops.js';
import { rampH, laneGrow, laneScale, restOn, queueCards, queueEdges, queueTop, hop, across, ease, clamp01 } from './paper-path.js';

export { TRAYS };
const O = W.OWN;
export const FROM = 0;          // the waiting sheet comes down your lane, from district 0 (billing)

const _e = new THREE.Euler();
const SP = W.SHEET_SP, V = W.LANE_SPEED;
const REST_Z = 0.32, REST_Y = 0.003, REST_YAW = -0.035;     // the waiting sheet on the pad (its tab clear of the trays)
const HERO_D = 0.58 * O;                                      // its depth (and 0.46 x O wide)
const TO_LANE = W.SHEET_W / (0.46 * O);                       // its scale as a plain lane sheet
// the stalled lane parks one sheet here (metres from the desk's centre); the next slot (+SP) is past the landing
const PARK = -1.0;
const QUEUE_BACK = 0.76, END_BACK = 0.4;                      // the queue stands back while the trays are up

export function buildYourDesk(scene, shared, laneMat){
  const C = new THREE.Vector3(W.SOFF, -W.RW, W.Z0);
  const top = C.y + W.DESK_TOP * O;
  const sg = builder();
  sheet(sg, 0.46 * O, 0.58 * O);
  const sheetGeo = toGeometry(sg);
  const wg = builder();
  sheet(wg, 0.46 * O, 0.58 * O, 0.08);     // the waiting sheet's quad also carries its proud tab
  const waitingGeo = toGeometry(wg);

  // uVermInk: how far its tab, mark and lines have printed (they print in as it comes off the lane)
  const sheetMat = inkMaterial(shared, objVert, { uDeskCenter: { value: C }, uIsSheet: { value: 1 }, uVermInk: { value: 1 } },
    { side: THREE.DoubleSide });
  sheetMat.uniforms.uVermOn.value = 1;
  const waiting = new THREE.Mesh(waitingGeo, sheetMat);
  waiting.name = 'waiting-sheet';
  scene.add(waiting);

  const trayGeo = trayGeometry();
  const trayMat = inkMaterial(shared, objVert, { uDeskCenter: { value: C }, uIsSheet: { value: 0 } });
  const trays = TRAYS.map((t, i) => {
    const m = new THREE.Mesh(trayGeo, trayMat);
    m.position.set(C.x + t.x * O, top, C.z + TRAY_Z);
    m.userData.tray = i;
    m.visible = false;
    scene.add(m);
    return m;
  });

  const dropMat = inkMaterial(shared, objVert, { uDeskCenter: { value: C }, uIsSheet: { value: 1 } },
    { side: THREE.DoubleSide });
  const drops = buildDrops(scene, sheetGeo, dropMat);

  // your lane's end (laneVert): the queue standing back, the landing moved back, and the cut past which the
  // lane's sheets are not drawn while the waiting sheet stands in for one
  const lu = laneMat.uniforms;
  lu.uYourBack = { value: 0 }; lu.uYourEnd = { value: 0 }; lu.uYourHalfD = { value: W.SHEET_D / 2 };

  // where the lane's sheets sit near your desk, as a function of the lane's travel u = yourT x speed:
  // the one lattice position in [lo, lo + SP)
  const latticeIn = (u, lo) => lo + ((((W.Z_START - W.Z0 + u - lo) % SP) + SP) % SP);
  const PHASE = (((PARK - (W.Z_START - W.Z0)) % SP) + SP) % SP;

  const S = {
    state: 'waiting', t0: 0, ringStart: -1, localStart: -1, yourT: PHASE / V, stallTarget: null, laneT: 0,
    tDec: 0, rA: 0, arr: null, hop: 0, hopSync: true,
  };
  const APPROVE = { lift: 0.7, away: 4.5, next: 6.5, land: 1.6 };
  // reject: the queue backs up until `back`, the sheet lifts off it at `off` and is out of sight by `gone`, the queue is
  // home again by `home`, and the next sheet comes off the lane at `next`
  const REJECT = { back: 2.6, off: 1.9, gone: 4.4, home: 5.3, next: 5.5, land: 1.6 };
  const BACK_V = 3.2;                       // m/s the rejected sheet and the queue behind it back up the lane
  const S3 = (t) => t * t * t - t * t * t * t / 2;          // the integral of smoothstep
  // how far the lane has backed up at age a: up to BACK_V over 0.7 s, easing to a stop by REJECT.back, then forward
  // again to where it stood
  const BACK_MAX = BACK_V * (0.35 + 1.3 + 0.3);
  function backedUp(a){
    if (a <= REJECT.back){
      const d = clamp01((a - 2.0) / 0.6);
      return BACK_V * (0.7 * S3(clamp01(a / 0.7)) + Math.max(0, Math.min(a, 2.0) - 0.7) + 0.6 * (d - S3(d)));
    }
    const t = clamp01((a - REJECT.back) / (REJECT.home - REJECT.back));
    return BACK_MAX * (1 - t * t * t * (t * (t * 6 - 15) + 10));
  }

  function alignTarget(t){
    const cur = ((t * V) % SP + SP) % SP;
    let d = (((PHASE - cur) % SP) + SP) % SP;
    if (d < 0.25 * SP) d += SP;
    return t + d / V;
  }

  function phaseOf(kind, a){
    if (kind === 'approve'){
      if (a < APPROVE.lift) return 'lifting';
      if (a < APPROVE.away) return 'away';
    } else if (a < REJECT.gone) return 'returning';
    const c = kind === 'approve' ? APPROVE : REJECT;
    if (a < c.next) return 'gap';
    return a < c.next + c.land ? 'arriving' : 'waiting';
  }

  const pose = { x: 0, y: 0, z: 0, sc: 1, tilt: 0, yaw: 0, ink: 1, visible: true };
  const pad = { x: 0, y: 0, z: 0 }, tray = { x: 0, y: 0, z: 0 }, hp = { x: 0, y: 0, z: 0 };
  const rest = { x: 0, y: 0, z: 0 }, to = { x: 0, y: 0, z: 0 };

  // the waiting sheet at rest: on the pad, or (policy beat) hopped S.hop of the way into the ask-me tray
  function restPose(tr){
    pad.x = W.LANE_X; pad.z = REST_Z; pad.y = REST_Y;
    tray.x = TRAYS[ASK].x * O; tray.z = TRAY_Z + 0.02; tray.y = TRAY.floor * tr + REST_Y;
    hop(pad, tray, TRAY.rim * tr + 0.07, S.hop, hp);
    const g = across(S.hop);
    pose.x = hp.x; pose.y = hp.y; pose.z = hp.z;
    pose.sc = 1 - 0.4 * g; pose.tilt = 0; pose.yaw = REST_YAW * (1 - g); pose.ink = 1; pose.visible = true;
  }
  const cards = [], then = [];
  let laneNow = { back: 0, end: 0 };
  // the waiting sheet as the queue's own card at lattice position r: its place, height, tilt and size, as the queue
  // lies now, or as it lay when the lane had travelled `u`
  function cardPose(r){
    let k = cards[0];
    for (const q of cards) if (Math.abs(q.r - r) < Math.abs(k.r - r)) k = q;
    return { z: k.c, y: k.h, tilt: -Math.atan(k.slope), sc: laneScale(k.r) * TO_LANE };
  }
  // the waiting sheet of scale sc at world z, lying `over` clear of the ramp and every card under it (in the queue as
  // it lies now, or in `list`)
  const edges = [];
  function ridePose(z, sc, over, list = cards){
    const k = restOn(z, HERO_D * sc / 2, (x) => Math.max(rampH(x), queueTop(list, x)) + over, queueEdges(list, edges));
    return { z, y: k.h, tilt: -Math.atan(k.slope), sc };
  }

  // whatever it is doing, the waiting sheet never lies under a sheet of the queue: lift it clear where it would.
  // The sheet is flat and so is every card, so it is enough to check at its own ends and at the cards' edges, along
  // both its sides and its middle (its plane placed as the mesh places it).
  const _q = new THREE.Quaternion(), _n = new THREE.Vector3(), _zs = [];
  function clearQueue(){
    if (Math.abs(pose.x - W.LANE_X) > 0.23 * O * pose.sc + 0.47) return;
    _n.set(0, 1, 0).applyQuaternion(_q.setFromEuler(_e.set(pose.tilt, pose.yaw, 0, 'YXZ')));
    const d = HERO_D * pose.sc, z0 = pose.z - 0.58 * d - 0.01, z1 = pose.z + 0.5 * d + 0.01;
    _zs.length = 0; _zs.push(z0, z1);
    for (const e of queueEdges(cards, edges)) if (e > z0 && e < z1) _zs.push(e);
    let need = 0;
    for (const z of _zs) for (const x of [-0.24 * O * pose.sc, 0, 0.24 * O * pose.sc]){
      const y = pose.y - (_n.x * x + _n.z * (z - pose.z)) / _n.y;
      need = Math.max(need, queueTop(cards, z) + 0.002 - y);
    }
    pose.y += need;
  }

  const api = {
    waiting, trays, C, top,
    canDecide: () => S.state === 'waiting',
    decide(kind, time){
      if (S.state !== 'waiting') return false;
      S.kind = kind; S.t0 = time; S.state = 'decided'; S.arr = null; S.hopSync = false;
      S.tDec = S.yourT; S.rA = latticeIn(S.yourT * V, PARK + SP - 0.44);
      if (kind === 'approve') S.ringStart = time; else S.localStart = time;
      return true;
    },
    // a click on a tray drops three sheets in; the ask tray takes them only with the waiting sheet settled in it
    burst(i, time){ if (i !== ASK || S.hop > 0.999) drops.burst(i, time); },
    // force a pose for captures: 'waiting', or 'approve' / 'reject' at a given age
    pose(kind, time, age = 1.5){
      S.stallTarget = null; S.yourT = PHASE / V;
      if (kind === 'waiting'){ S.state = 'waiting'; S.ringStart = -1; S.localStart = -1; return; }
      api.decide(kind, time - age);
    },
    state: () => (S.state === 'waiting' ? 'waiting' : S.phase),
    // a small bump on approve: the camera leans in toward the sheet and back
    pulse(time){
      if (S.state === 'waiting' || S.kind !== 'approve') return 0;
      const a = (time - S.t0) / 1.2;
      return a > 0 && a < 1 ? Math.sin(Math.PI * a) ** 2 : 0;
    },
    update(dt, time, ctx){
      const tr = ctx.trays;
      const a = time - S.t0;
      S.phase = S.state === 'waiting' ? 'waiting' : phaseOf(S.kind, a);
      if (S.phase === 'waiting') S.state = 'waiting';
      const release = S.state !== 'waiting' && S.kind === 'approve' && (S.phase === 'lifting' || S.phase === 'away' || S.phase === 'gap');
      // the next waiting sheet comes off the lane: the front sheet wholly on the desk end of the lane turns into it,
      // and the lane stalls once the sheet behind it is parked
      if (S.phase === 'arriving' && !S.arr){
        const u0 = S.yourT * V, r0 = latticeIn(u0, PARK - 0.44);
        S.arr = { u0, r0 };
        S.stallTarget = ctx.still ? null : S.yourT + (PARK + SP - r0) / V;
      }

      // the lane over your desk stalls while a sheet waits for you, runs on after an approval, and backs up
      // with a rejected sheet
      if (S.state !== 'waiting' && S.kind === 'reject' && a < REJECT.home){
        // only what is still upstream backs up: the sheets already delivered stay gone (the cut below)
        S.stallTarget = S.tDec;
        S.yourT = S.tDec - backedUp(a) / V;
      } else if (ctx.still){
        S.yourT = PHASE / V;
      } else if (release){
        S.stallTarget = null;
        S.yourT += dt * (S.phase === 'away' ? 1.7 : 1.0);
      } else {
        if (S.stallTarget === null) S.stallTarget = alignTarget(S.yourT);
        S.yourT += (S.stallTarget - S.yourT) * (1 - Math.exp(-dt * 1.6));
      }
      shared.uYourT.value = S.yourT;
      const u = S.yourT * V;

      // approve: a ring runs out from your desk round the drum and away down it, desks lifting as it passes,
      // and every lane surges. Reject: a smaller pulse runs down the one district the sheet came from.
      const ra = S.ringStart >= 0 ? time - S.ringStart : -1;
      shared.uRingFront.value = ra >= 0 && ra < 40 ? 4 * ra + 8 * ra * ra : -1;
      shared.uRingAmp.value = ra >= 0 ? 0.55 * Math.exp(-ra / 14) * Math.min(ra / 0.25, 1) : 0;
      const la = S.localStart >= 0 ? time - S.localStart : -1;
      shared.uLocal.value.set(la >= 0 && la < 12 ? 2 + 10 * la + 3 * la * la : -1, la >= 0 ? 0.5 * Math.exp(-la / 4) * Math.min(la / 0.3, 1) : 0, FROM, 0);
      const surge = ra >= 0 ? 2.2 * Math.exp(-ra / 3) * Math.min(ra / 0.4, 1) : 0;
      if (ctx.still) S.laneT = time; else S.laneT += dt * (1 + surge) * (ctx.boost || 1);   // ctx.boost: 18:00, the lanes run on faster once you leave
      shared.uLaneT.value = S.laneT;

      // the queue stands back off the desk while the trays are up (done before they are tall enough to touch it)
      const stand = ease(clamp01(tr / 0.15));
      const back = QUEUE_BACK * stand;
      lu.uYourBack.value = back;
      lu.uYourEnd.value = END_BACK * stand;
      // the lane's sheets past the cut are not drawn while the waiting sheet stands in for the one it came off as;
      // once that slot has run on past the landing, the lane hides it anyway
      let cut = 1e4;
      const slot = S.arr ? S.arr.r0 + (u - S.arr.u0) : 0;
      // reject: the rejected sheet's own slot and every slot past it (all delivered) stay empty while the lane backs up
      const rejSlot = S.rA - (S.tDec * V - u);
      if (S.state !== 'waiting' && S.kind === 'reject' && S.phase !== 'arriving') cut = rejSlot - 0.42;
      if (S.phase === 'arriving') cut = slot - 0.42;
      else if (S.arr && S.phase === 'waiting'){ if (slot < -0.3) cut = slot - 0.42; else S.arr = null; }
      shared.uYourCut.value = C.z + cut;
      queueCards(u, back, lu.uYourEnd.value, cut, cards);
      laneNow.back = back; laneNow.end = lu.uYourEnd.value;

      // the waiting sheet. Its hop into the ask-me tray follows the scroll while it waits; a decision holds it where it
      // is, the next sheet comes off the lane straight to where it belongs now (the pad, or the tray with the trays up),
      // and if it was not settled in sync it catches up with the scroll over 0.7 s, then follows it again
      const want = ease(clamp01(tr * 1.4 - 0.2));
      if (ctx.still || S.phase === 'arriving' || (S.state === 'waiting' && S.hopSync)) S.hop = want;
      else if (S.state === 'waiting'){
        S.hop += Math.min(Math.max(want - S.hop, -dt / 0.7), dt / 0.7);
        if (Math.abs(want - S.hop) < 1e-3){ S.hop = want; S.hopSync = true; }
      }
      restPose(tr);
      if (S.phase === 'lifting' || S.phase === 'away'){
        // approved: it lifts off the desk and sails away down the drum, gathering speed
        const t = Math.max(a - APPROVE.lift, 0);
        pose.y += 0.3 * ease(Math.min(a / APPROVE.lift, 1)) + 0.5 * t + 0.35 * t * t;
        pose.z -= 1.2 * t + 2.2 * t * t;
      } else if (S.phase === 'returning'){
        // rejected: it takes its slot at the front of the queue and backs up the lane with it, then lifts off and flies
        // on back up the lane, the way it came, while the queue comes forward again
        // its place: the front card of the queue, full size (its slot backs through the landing, where lane sheets
        // are drawn shrinking), lying on the card behind it
        const front = (age, list) => { const r = S.rA - backedUp(age); return ridePose(r - laneNow.back, laneGrow(r) * TO_LANE, 0.003, list); };
        if (a < REJECT.off){
          const k = front(a), m = ease(clamp01(a / 0.7));
          // onto its slot: a slide, or over the trays when they are up
          rest.x = pose.x; rest.y = pose.y; rest.z = pose.z; to.x = W.LANE_X; to.y = k.y; to.z = k.z;
          hop(rest, to, TRAY.rim * tr + 0.07, m, hp);
          for (const c of ['x', 'y', 'z']){ const lin = rest[c] + (to[c] - rest[c]) * m; pose[c] = lin + (hp[c] - lin) * stand; }
          pose.sc += (k.sc - pose.sc) * m; pose.tilt = k.tilt * m; pose.yaw *= 1 - m;
        } else {
          const u0 = S.tDec * V - backedUp(REJECT.off);
          const k = front(REJECT.off, queueCards(u0, laneNow.back, laneNow.end, S.rA - backedUp(REJECT.off) - 0.42, then)), t = a - REJECT.off;
          pose.x = W.LANE_X; pose.sc = k.sc; pose.yaw = 0; pose.tilt = k.tilt * Math.max(1 - t / 0.5, 0);
          pose.z = k.z - (BACK_V * t + 1.6 * t * t);
          pose.y = k.y + 0.2 * t + 0.5 * t * t;
        }
      } else if (S.phase === 'gap'){
        pose.visible = false;
      } else if (S.phase === 'arriving'){
        // it comes off the lane as the card it was, slides onto the pad, and its tab, mark and lines print in
        const c = S.kind === 'approve' ? APPROVE : REJECT;
        const k = clamp01((a - c.next) / c.land), ek = ease(k), yk = ease(clamp01((k - 0.3) / 0.7));
        const from = cardPose(slot);
        rest.x = W.LANE_X; rest.y = from.y; rest.z = from.z; to.x = pose.x; to.y = pose.y; to.z = pose.z;
        hop(rest, to, TRAY.rim * tr + 0.07, k, hp);           // over the trays, when they are up
        pose.x = W.LANE_X + (pose.x - W.LANE_X) * ek;
        pose.z = from.z + (pose.z - from.z) * ek;
        pose.y = from.y + (pose.y - from.y) * yk;
        pose.x += (hp.x - pose.x) * stand; pose.y += (hp.y - pose.y) * stand; pose.z += (hp.z - pose.z) * stand;
        pose.sc = from.sc + (pose.sc - from.sc) * ek;
        pose.tilt = from.tilt * (1 - ek); pose.yaw *= ek;
        pose.ink = ease(clamp01((k - 0.15) / 0.7));
      }
      if (pose.visible) clearQueue();
      waiting.position.set(C.x + pose.x, top + pose.y, C.z + pose.z);
      waiting.scale.set(pose.sc, 1, pose.sc);
      waiting.rotation.copy(_e.set(pose.tilt, pose.yaw, 0, 'YXZ'));
      waiting.visible = pose.visible;
      sheetMat.uniforms.uVermInk.value = pose.ink;

      // trays rise out of the desk, and sheets hop into them
      trays.forEach((m) => { m.visible = tr > 0.01; m.scale.set(O, Math.max(tr, 0.001) * O, O); });
      shared.uTrays.value = tr;
      // no sheet hops off the lane while a decision is under way (the lane is backing up or delivering the next sheet)
      const c = S.kind === 'approve' ? APPROVE : REJECT;
      const quiet = S.state === 'waiting' && !S.arr ? null : [S.t0, S.t0 + c.next + c.land];
      drops.update(time, { C, top, tr, back, cards, quiet, askBase: 1, askHold: clamp01((S.hop - 0.96) / 0.04), still: ctx.still });
    },
  };
  return api;
}
