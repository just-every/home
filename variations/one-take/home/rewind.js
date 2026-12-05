// "You said yes once.": one press of Approve and the whole flight plays backwards, all the way to the customer's
// desk, holds there while the answer lands, then runs forward again to where the page is.
const BACK = 5.0, HOLD = 1.6, FWD = 2.8, LEAD_IN = 0.9;
const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function setupRewind({ bar, tag, cap }){
  let t0 = -1, from = 0;
  return {
    get active(){ return t0 >= 0; },
    start(now, p){ if (t0 >= 0) return; t0 = now + LEAD_IN; from = p; },
    // the forced flight position now (or null when not replaying); target: where the scroll is
    update(now, target){
      if (t0 < 0) return null;
      const a = now - t0;
      let p, phase;
      if (a < 0){ p = from; phase = 'lead'; }
      else if (a < BACK){ p = from * (1 - inOut(a / BACK)); phase = 'back'; }
      else if (a < BACK + HOLD){ p = 0; phase = 'hold'; }
      else if (a < BACK + HOLD + FWD){ p = target * inOut((a - BACK - HOLD) / FWD); phase = 'fwd'; }
      else { t0 = -1; bar.classList.remove('on'); tag.classList.remove('on'); cap.classList.remove('on'); document.documentElement.classList.remove('replaying'); return null; }
      document.documentElement.classList.toggle('replaying', phase !== 'lead');
      bar.classList.toggle('on', phase === 'back' || phase === 'hold');
      bar.style.setProperty('--k', (phase === 'back' ? 1 - Math.min(a / BACK, 1) : 0).toFixed(3));
      tag.classList.toggle('on', phase === 'hold');
      cap.classList.toggle('on', phase === 'back' && a < BACK - 0.4);
      return { p, phase, dir: phase === 'back' ? -1 : 1 };
    },
  };
}
