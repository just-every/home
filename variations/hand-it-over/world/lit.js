// The lever's light: which districts are handed over. A district switching on lights from the eye outward to the
// horizon (the shader's front, glsl-common.js litLevel), its marks keep their colours, its sheets start moving with a
// surge that settles to its own rhythm, and its heartbeat starts. Off is the same in reverse, without the surge.
import { DISTRICTS } from './district-data.js';

// the order the lever hands districts over: the support inbox on the floor first, then outward up both walls until
// the ring closes over the vault
export const ORDER = [8, 0, 7, 1, 6, 2, 5, 3, 4];
export const NOTCHES = ORDER.map((d) => DISTRICTS[d].name);
export const NOTCH_PASTELS = ORDER.map((d) => DISTRICTS[d].pastel);
// the tool whose mark stands for each department on its lever button: the one that reads best as a small ink mark
const ICON = { Billing: 'nectar', Books: 'coaster', Status: 'oncall', Hiring: 'lodge', Orders: 'pier', Sales: 'dial', Team: 'nook', 'Field service': 'glove', Support: 'happytohelp' };
export const NOTCH_TOOLS = ORDER.map((d) => ICON[DISTRICTS[d].name]);

export function setupLit(shared){
  const N = DISTRICTS.length;
  const on = new Array(N).fill(false);
  const level = new Array(N).fill(0);     // eased 0..1, for the lane clocks and the plates
  const since = new Array(N).fill(-1e3);  // when each last switched on
  const force = new Array(N).fill(0);    // how hard each district's notch landed (later notches land harder)
  const lit = shared.uLit.value, clocks = shared.uDistT.value;
  let count = 0, allAt = -1, all = 0;

  function set(d, v, time, w){
    if (on[d] === v) return;
    on[d] = v;
    // from the level it shows near the eye now, to the new one; the front starts from here
    force[d] = w;
    lit[d].set(level[d], v ? 1 : 0, time, w);
    if (v) since[d] = time;
  }

  return {
    on, level,
    get count(){ return count; },
    // seconds since everything was handed over (<0: it is not)
    allAge(time){ return allAt < 0 ? -1 : time - allAt; },
    // n of the nine handed over, in ORDER; instant lights everything at once (stills)
    setCount(n, time, instant = false){
      const was = count;
      count = Math.max(0, Math.min(N, Math.round(n)));
      ORDER.forEach((d, i) => set(d, i < count, time, (i + 1) / N));
      if (count === N && was < N){ allAt = time; shared.uBlast.value = instant ? -1 : time; }
      if (count < N) allAt = -1;
      if (instant){
        ORDER.forEach((d, i) => { level[d] = i < count ? 1 : 0; lit[d].set(level[d], level[d], -1e3, force[d]); });
        all = count === N ? 1 : 0;
      }
    },
    update(dt, time){
      // everything: the colour blazes up at the front's pace and the sheets pour down every lane
      all += ((allAt >= 0 ? 1 : 0) - all) * (1 - Math.exp(-dt * (allAt >= 0 ? 2.2 : 5)));
      shared.uAll.value = all;
      shared.uPour.value = all;
      const pour = allAt >= 0 ? 10 * Math.exp(-(time - allAt) / 1.6) + 0.6 : 0;
      for (let d = 0; d < N; d++){
        const target = on[d] ? 1 : 0;
        level[d] += (target - level[d]) * (1 - Math.exp(-dt * 5));
        if (Math.abs(target - level[d]) < 1e-3) level[d] = target;
        // a district starts its work with a rush of sheets, then settles to its own pace
        const age = time - since[d];
        const surge = on[d] ? (2 + 6 * force[d]) * Math.exp(-age / 0.9) * Math.min(age / 0.15, 1) : 0;
        clocks[d] += dt * level[d] * (1 + surge + pour);
      }
    },
  };
}
