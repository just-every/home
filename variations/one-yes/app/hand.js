// The hand: a soft ring that is the visitor's touch on the field. At first a ghost drives it along the opening trail
// with a short cue; the moment the real pointer moves it follows that instead. On a touch screen only the ghost shows.
import * as THREE from 'three';
import { STILL } from './config.js';
import { twist, dropAt } from './twist.js';

const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;

export function wireHand(world, el) {
  const cue = el.querySelector('.cue');
  cue.textContent = FINE ? 'Sweep your cursor across the tiles' : 'Drag across the tiles';
  const v = new THREE.Vector3(), jobs = document.getElementById('jobs');
  let ghosting = false, real = false;

  const put = (x, y) => { el.style.transform = `translate(${x}px, ${y}px)`; };
  const on = (flag) => el.classList.toggle('on', flag);

  // the field is on screen and the page has not moved on to the wall below it
  const onField = () => world.live && world.stage === 'field' && jobs.getBoundingClientRect().top > innerHeight * 0.35;

  function ghost(x, z, u) {
    if (real) return;
    if (!onField()) { ghostEnd(); return; }
    ghosting = true;
    const t = twist(x, z);   // the trail is in field coordinates; the picture draws the field curved
    v.set(t.x, 0.55 - dropAt(t.x, t.z), t.z).project(world.camera);
    const sx = Math.min(innerWidth - 36, Math.max(36, ((v.x + 1) / 2) * innerWidth));   // the ghost stays on screen
    put(sx, ((1 - v.y) / 2) * innerHeight);
    el.classList.toggle('flip', sx > innerWidth * 0.5);
    el.classList.add('ghost');
    on(true);
    el.classList.toggle('cue-on', u < 0.92);
  }
  function ghostEnd() { ghosting = false; if (!real) { on(false); el.classList.remove('ghost', 'cue-on'); } }

  if (FINE && !STILL) {
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      real = true;
      if (ghosting) { ghosting = false; el.classList.remove('ghost', 'cue-on'); }
      const free = onField() && !e.target.closest('button, a, input, form, header, .no-knock');
      on(free);
      if (free) put(e.clientX, e.clientY);
    }, { passive: true });
    document.addEventListener('pointerleave', () => on(false));
  }
  // the ring belongs to the field: once the page has moved on, it goes
  function tick() {
    if (ghosting || !el.classList.contains('on')) return;
    if (!onField()) on(false);
  }
  return { ghost, ghostEnd, tick };
}
