// What stays yours: the leaflet opens as its section scrolls in (keep.css draws it from --open, 0 shut to 1 flat).
// The reduced-motion visitor and the still see it open.
import { smooth } from './spring.js';

export function createKeep(still) {
  const el = document.querySelector('.keep');
  const sheet = el.querySelector('.keep-sheet');
  if (still) return { update() {} };
  let shown = -1;
  return {
    update() {
      const r = sheet.getBoundingClientRect(), vh = innerHeight;
      // shut while it rises, open by the time the sheet's middle reaches the middle of the window
      const open = smooth(0.95, 0.55, (r.top + r.height / 2) / vh);
      if (Math.abs(open - shown) > 0.001) { shown = open; el.style.setProperty('--open', open.toFixed(4)); }
    },
  };
}
