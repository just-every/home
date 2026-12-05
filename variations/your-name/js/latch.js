// A fade that runs in time rather than with the scroll. The scroll only says which way it should go, so wherever the
// scroll stops, what it drives comes to rest fully shown or fully gone. up / down: seconds to run each way (down
// defaults to up). dt 0 (a still) sets it at once.
export function latch(up, down = up){
  let v = 0;
  return (want, dt) => {
    if (!dt) return (v = want);
    v = want > v ? Math.min(want, v + dt / up) : Math.max(want, v - dt / down);
    return v;
  };
}
