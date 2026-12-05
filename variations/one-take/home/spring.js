// Critically damped spring for the scroll position, stepped exactly (not by Euler), and never carried past its
// target: if a step would cross the target it lands there and stops, so the camera never overshoots.
export function makeSpring(stiffness = 42){
  const w = Math.sqrt(stiffness);
  return {
    x: 0, v: 0,
    step(target, dt){
      const e = this.x - target, k = this.v + w * e, ex = Math.exp(-w * dt);
      const x = target + (e + k * dt) * ex;
      const v = (this.v - w * k * dt) * ex;
      if ((x - target) * e < 0){ this.x = target; this.v = 0; } else { this.x = x; this.v = v; }
      return this.x;
    },
    set(x){ this.x = x; this.v = 0; },
  };
}
