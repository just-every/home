// The one-shot moments: the sheet dropping onto the page on arrival, and the yes that springs the whole company back
// up out of the folded sheet before it folds itself away again. The Review strip replays them.
import { smooth } from './spring.js';

export function createMoments({ still, go }) {
  let burstAt = -1;
  const arrival = [];
  return {
    onArrival(f) { arrival.push(f); },
    arrive() { if (!still) arrival.forEach((f) => f()); },
    approve() { burstAt = performance.now(); },
    play(what) {
      if (what === 'arrival') { go(0); if (!still) arrival.forEach((f) => f()); }
      if (what === 'approve') { go(4.93); setTimeout(() => { burstAt = performance.now(); }, 350); }
    },
    // 0..1: how far the yes has the company back up
    burst(now) {
      if (burstAt < 0) return 0;
      const s = (now - burstAt) / 1000;
      // (it counts as bursting a while after it has let go, while the paper finishes folding)
      if (s > 6.5) { burstAt = -1; return 0; }
      return smooth(0, 0.25, s) * (1 - smooth(3.3, 4.4, s));
    },
    bursting() { return burstAt >= 0; },
    // 0..1: how far the yes has let go (the company folding back down)
    released(now) { return burstAt < 0 ? 0 : smooth(3.2, 3.9, (now - burstAt) / 1000); },
  };
}
