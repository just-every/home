// "Say yes.": the waitlist form is the kit's own. When it answers that you are on the list, the field whites out and the
// yes runs across it again from the middle of the page. The review strip replays that moment.
import { initWaitlists } from '/kit/js/waitlist.js';

export function wireClose(world, form, replay) {
  initWaitlists();
  function yes() {
    const g = world.ground(innerWidth / 2, innerHeight * 0.55);
    if (!g) return;
    world.field.reset();
    world.field.wave(g.x, g.z, world.now + 0.12, { secs: 1.8, hold: 1e8, back: 0 });
  }
  new MutationObserver((list) => {
    for (const m of list) for (const n of m.addedNodes) if (n.classList?.contains('waitlist-done')) yes();
  }).observe(form.parentElement, { childList: true });
  replay.addEventListener('click', () => {
    document.getElementById('close').scrollIntoView({ block: 'end' });
    setTimeout(yes, 500);
  });
}
