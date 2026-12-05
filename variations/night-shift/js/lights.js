// The lights: one master switch. Off sends darkness out from your desk down the whole hall, lamp by lamp;
// on brings them back the same way. Nothing else on the page can do it.
export function setupLights(stage, shared, getTime, frozen){
  const btn = stage.querySelector('.master-switch');
  const st = { on: true, t0: -1e9 };
  btn.addEventListener('click', () => {
    st.on = !st.on; st.t0 = getTime() - (frozen ? 60 : 0);
    btn.setAttribute('aria-checked', String(st.on));
  });
  let shown = null;
  return {
    update(time, amount){
      const a = time - st.t0;
      const front = 25 * a + 220 * a * a;
      if (!st.on) shared.uOff.value.set(front, 1);
      else if (a < 6) shared.uOff.value.set(front, 2);
      else shared.uOff.value.set(0, 0);
      const k = amount.toFixed(2);
      if (k !== shown){
        shown = k;
        stage.style.opacity = k;
        stage.style.visibility = amount > 0.02 ? 'visible' : 'hidden';
      }
      // the city is a little darker while the lamps are out
      return st.on ? 1 : 0.55;
    },
  };
}
