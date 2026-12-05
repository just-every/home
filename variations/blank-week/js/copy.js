// The words over the canvas: each beat's opacity is written from the scroll, only when it changes.
export function setupCopy(){
  const els = [...document.querySelectorAll('[data-beat]')];
  return {
    update(state){
      for (let i = 0; i < els.length; i++){
        const el = els[i], o = state.copy[i];
        const key = o.toFixed(3);
        if (el._o === key) continue;
        el._o = key;
        el.style.opacity = key;
        el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
        if (!el.classList.contains('wk-booked')) el.style.transform = `translateY(${((1 - o) * 14).toFixed(1)}px)`;
      }
      return state;
    },
  };
}
