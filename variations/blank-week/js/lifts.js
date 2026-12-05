// How far each day has gone. Scroll sets a floor under each day (timeline.js); a click on a day, or the opening
// Monday, sets off that day's lift on the clock, which then holds.
import { scrollLift } from './timeline.js';

const DURATION = 2.4;
const smooth = (x) => x * x * (3 - 2 * x);

export function makeLifts(){
  const started = new Array(7).fill(-1);
  const origin = new Float32Array(7);   // where along the day the wave starts: 0 the morning end, 1 the evening end
  return {
    origin,
    start(d, now, at = 0){ if (started[d] < 0){ started[d] = now; origin[d] = at; } },
    gone(d){ return started[d] >= 0; },
    // the value for day d at scroll position p and clock time now
    at(d, p, now){
      const s = scrollLift(p, d);
      if (started[d] < 0) return s;
      return Math.max(s, smooth(Math.min(Math.max((now - started[d]) / DURATION, 0), 1)));
    },
  };
}
