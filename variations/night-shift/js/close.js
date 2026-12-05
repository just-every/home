// The close: when the waitlist form really succeeds (waitlist.js swaps in its answer), the city brightens in a
// crest of light from your desk to the horizon. The Review strip can play it too.
export function setupClose(form, getTime){
  const st = { t0: -1e9 };
  const play = () => { st.t0 = getTime(); };
  new MutationObserver(() => { if (form.hidden) play(); }).observe(form, { attributes: true, attributeFilter: ['hidden'] });
  return {
    play,
    wave(time){
      const w = time - st.t0;
      if (w < 0 || w > 12) return null;
      return [40 * w + 260 * w * w, Math.exp(-w / 2.2) * Math.min(w / 0.2, 1), Math.exp(-w / 3) * Math.min(w / 0.4, 1)];
    },
  };
}
