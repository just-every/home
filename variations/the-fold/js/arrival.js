// The arrival: the sheet lands, then opens by itself and the whole company pops up in a wave, before anyone
// scrolls. It works as a floor under the story time (hold): the paper chases max(scroll time, hold). The floor stays
// up, so the landing and "Unfold it." always show the company standing, also on the way back up the page.
export const UP = 2.03;          // the story time where everything stands
const FOLDED = 1.67;             // every fold open (the last one opens by 1.66)

export function createArrival(still) {
  let hold = still ? UP : 0, playing = false, wait = 0;
  return {
    start() {
      if (still) { hold = UP; return; }
      hold = 0; playing = true; wait = 0.42;
    },
    // flat: the sheet lies flat (pop-ups may stand)
    step(dt, flat) {
      if (playing) {
        if (wait > 0) wait -= dt;
        // the folds open fast, outer first; then, once the paper is flat, the company stands up in a wave
        else if (hold < FOLDED) hold = Math.min(FOLDED, Math.max(hold, 0.3) + dt * 2.4);
        else if (flat) hold = Math.min(UP, hold + dt * 0.8);
        if (hold >= UP) playing = false;
      }
      return hold;
    },
  };
}
