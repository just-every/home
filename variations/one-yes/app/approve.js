// The one yes: a wave from the button out to the horizon, the whole field to colour, then every tile stands again.
export function wireApprove(world, button) {
  const ring = button.parentElement.querySelector('.approve-ring');
  function press() {
    const r = button.getBoundingClientRect();
    const g = world.ground(r.left + r.width / 2, r.top + r.height * 0.55);
    if (g) world.field.wave(g.x, g.z, world.now);
    ring.classList.remove('go'); void ring.offsetWidth; ring.classList.add('go');
  }
  button.addEventListener('pointerdown', (e) => { if (e.button === 0) { button.classList.add('is-down'); } });
  addEventListener('pointerup', () => button.classList.remove('is-down'));
  button.addEventListener('click', press);
  return press;
}
