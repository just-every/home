// Your desk, kept clear: the lane over it runs on and every sheet that comes down it is taken before it lands, so
// nothing waits on you here (the one question that does is the runs section's sheet). The four policy trays and the
// sheets that drop into them are kept for the story's tray beat.
import * as THREE from 'three';
import { W, inkMaterial, objVert } from './world.js';
import { builder, sheet, toGeometry } from './geometry.js';
import { TRAYS, TRAY_Z, trayGeometry } from './trays.js';
import { buildDrops } from './drops.js';
import { queueCards, ease, clamp01 } from './paper-path.js';

export { TRAYS };
const O = W.OWN;
const SP = W.SHEET_SP, V = W.LANE_SPEED;
const PARK = -1.0;                               // where a still frame shows the lane's front sheet (m from the desk)
const QUEUE_BACK = 0.76, END_BACK = 0.4;         // the queue stands back while the trays are up

export function buildYourDesk(scene, shared, laneMat){
  const C = new THREE.Vector3(W.SOFF, -W.RW, W.Z0);
  const top = C.y + W.DESK_TOP * O;
  const sg = builder();
  sheet(sg, 0.46 * O, 0.58 * O);
  const sheetGeo = toGeometry(sg);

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
  const dropMat = inkMaterial(shared, objVert, { uDeskCenter: { value: C }, uIsSheet: { value: 1 } }, { side: THREE.DoubleSide });
  const drops = buildDrops(scene, sheetGeo, dropMat);

  // your lane's end (laneVert): the queue standing back and the landing moved back while the trays are up; no cut
  const lu = laneMat.uniforms;
  lu.uYourBack = { value: 0 }; lu.uYourEnd = { value: 0 }; lu.uYourHalfD = { value: W.SHEET_D / 2 };

  const STILL_T = ((((PARK - (W.Z_START - W.Z0)) % SP) + SP) % SP) / V;
  let yourT = STILL_T, laneT = 0;
  const cards = [];

  return {
    trays, C, top,
    burst(i, time){ drops.burst(i, time); },
    update(dt, time, ctx){
      const tr = ctx.trays;
      if (ctx.still){ yourT = STILL_T; laneT = time; } else { yourT += dt; laneT += dt; }
      shared.uYourT.value = yourT;
      shared.uLaneT.value = laneT;
      const stand = ease(clamp01(tr / 0.15));
      lu.uYourBack.value = QUEUE_BACK * stand;
      lu.uYourEnd.value = END_BACK * stand;
      queueCards(yourT * V, lu.uYourBack.value, lu.uYourEnd.value, 1e4, cards);
      trays.forEach((m) => { m.visible = tr > 0.01; m.scale.set(O, Math.max(tr, 0.001) * O, O); });
      shared.uTrays.value = tr;
      drops.update(time, { C, top, tr, back: lu.uYourBack.value, cards, quiet: null, askBase: 0, askHold: 0, still: ctx.still });
    },
  };
}
