// The lever: a heavy handle in a groove from "one job" to "everything", nine notches (one per department) and a
// button for each department. Drag the grip (lever-grab.js, with the weight of lever-motion.js), tap a department or
// an end, tap the groove, or use the arrow keys. The handle runs from 0 (parked: nothing handed over) to 1; notch i
// sits at i/9. A department lights the moment the handle reaches its notch, not when it is let go.
import { makeMotion } from './lever-motion.js';
import { setupGrab } from './lever-grab.js';

const N = 9;
const countAt = (p) => Math.max(0, Math.min(N, Math.floor(p * N + 0.3)));

// root: .lever; names, colours, tools: the nine departments' names, pastels and lead tools (their marks);
// sayings[n]: what it says as notch n goes; onCount(n): the handed-over count changed
export function setupLever(root, { names, colours, tools, onCount, sayings }){
  const track = root.querySelector('.lever-track');
  const fill = root.querySelector('.lever-fill');
  const ticks = root.querySelector('.lever-ticks');
  const depts = root.querySelector('.lever-depts');
  const say = root.querySelector('.lever-say');
  const nowTag = root.querySelector('.lever-now');
  const at = (i) => `${(i / N) * 100}%`;
  fill.innerHTML = colours.map((c) => `<i style="background:${c}"></i>`).join('');
  ticks.innerHTML = names.map((_, i) => `<li style="left:${at(i + 1)}"></li>`).join('');
  depts.innerHTML = names.map((nm, i) => `<button type="button" class="dept" data-to="${i + 1}" aria-pressed="false" style="--x:${at(i + 1)};--c:${colours[i]}"><span class="dept-lamp" aria-hidden="true"></span><span class="dept-name">${nm}</span></button>`).join('');
  const segs = [...fill.children], buttons = [...depts.children];
  // each key carries its lead tool's mark in its own colours, drawn in the key's own little tree so a mark's styles
  // stay inside it (and always its light-paper version: the plate is the same in any light)
  buttons.forEach((b, i) => fetch(`/marks/${tools[i]}.svg`).then((r) => r.text()).then((svg) => {
    b.firstChild.attachShadow({ mode: 'open' }).innerHTML = `<style>svg{display:block;width:100%;height:100%}</style>${svg.replace(/@media[^{]*\{([^{}]*\{[^{}]*\})*[^{}]*\}/g, '')}`;
  }));

  let count = 0, touched = false, sayTimer = 0, dareTimer = 0;

  function render(pos, lean){
    root.style.setProperty('--p', pos.toFixed(4));
    // at rest the stick leans out toward the end it is nearest (less on a phone, where the knob would leave the screen)
    const span = innerWidth < 760 ? 9 : 16;
    root.style.setProperty('--lean', `${(-span + 2 * span * pos + lean).toFixed(2)}deg`);
    const n = countAt(pos);
    if (n !== count) land(n);
    // while it is held, the readout names the department under the knob; let go, the last one handed over
    readout(motion?.holding ? Math.round(pos * N) : count);
    placeSay(pos);
  }
  function land(n){
    const up = n > count;
    count = n;
    segs.forEach((s, i) => s.classList.toggle('on', i < n));
    buttons.forEach((b, i) => {
      if (i < n && !b.classList.contains('on')){ b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
      b.classList.toggle('on', i < n); b.classList.toggle('here', i === n - 1); b.setAttribute('aria-pressed', String(i < n));
    });
    // each notch lands a little harder than the last; handing back is a lighter click
    root.style.setProperty('--k', up ? (n / N).toFixed(3) : '0.15');
    root.classList.remove('thunk'); void root.offsetWidth; root.classList.add('thunk');
    if (up && motion?.holding) navigator.vibrate?.(8);
    track.setAttribute('aria-valuenow', String(n));
    track.setAttribute('aria-valuetext', n === 0 ? 'Nothing yet' : n === N ? 'Everything' : `${n} of 9: ${names.slice(0, n).join(', ')}`);
    speak(up ? sayings[n] : `${names[n]}: yours again.`);
    onCount(n);
  }
  // the phone's readout: a department named on the plate in its own colour
  let shown = -1;
  function readout(k){
    if (k === shown) return;
    shown = k;
    nowTag.textContent = k === 0 ? 'Nothing yet' : k === N && count === N ? 'All nine' : names[k - 1];
    nowTag.style.setProperty('--c', k === 0 ? 'transparent' : k === N && count === N ? '#fffcf4' : colours[k - 1]);
    nowTag.classList.toggle('on', k > 0);
  }
  // the bubble points at the handle but never leaves the screen; its tail keeps pointing at the handle
  function placeSay(pos){
    const r = root.getBoundingClientRect(), t = track.getBoundingClientRect();
    const want = t.left + pos * t.width, half = say.offsetWidth / 2 + 8;
    const at = Math.min(Math.max(want, half), innerWidth - half);
    say.style.left = `${at - r.left}px`;
    say.style.setProperty('--tail', `${(want - at).toFixed(1)}px`);
  }
  function speak(text, ms = 1600){
    say.textContent = text;
    placeSay(motion ? motion.pos : 0);
    say.classList.add('show');
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => say.classList.remove('show'), ms);
  }
  // hitting an end: the plate takes the blow
  function stop(force, end){
    root.style.setProperty('--slam', force.toFixed(3));
    root.style.setProperty('--dir', end ? '1' : '-1');
    root.classList.remove('slam', 'at-a', 'at-b'); void root.offsetWidth; root.classList.add('slam', end ? 'at-b' : 'at-a');
  }

  const motion = makeMotion({ n: N, onMove: render, onStop: stop });
  function first(){
    if (touched) return;
    touched = true;
    clearTimeout(dareTimer);
    root.classList.remove('nudge');
  }
  setupGrab(root, { track, motion, n: N, onTake: first });

  // a department: hand over everything up to it; the one already on top goes back to you
  const goto = (to) => { first(); motion.send(to === count && to === Math.round(motion.target * N) && to > 0 && to < N ? to - 1 : to); };
  buttons.forEach((b) => b.addEventListener('click', () => goto(+b.dataset.to)));
  root.querySelectorAll('.lever-end').forEach((b) => b.addEventListener('click', () => { first(); motion.send(+b.dataset.to); }));

  // the keys work wherever focus is on the lever (the groove, a department, an end)
  root.addEventListener('keydown', (e) => {
    const n = Math.round(motion.target * N);
    const to = { ArrowRight: n + 1, ArrowUp: n + 1, ArrowLeft: n - 1, ArrowDown: n - 1, Home: 0, End: N, PageUp: n + 3, PageDown: n - 3 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    first();
    motion.send(Math.min(Math.max(to, 0), N));
  });
  addEventListener('resize', () => render(motion.pos, 0));

  // untouched for a moment: the grip rocks in its slot and says what to do
  dareTimer = setTimeout(() => {
    if (touched) return;
    root.classList.add('nudge');
    speak('Pull me across.', 2600);
  }, 1800);
  render(0, 0);
  return {
    // captures (?lever=N) jump straight there
    set(n, instant){ first(); if (instant) motion.jump(n); else motion.send(n); },
    get count(){ return count; },
  };
}
