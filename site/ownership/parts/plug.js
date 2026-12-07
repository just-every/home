// Pull the plug (plug.css), lifted from stop-paying-rent's "Pull the plug. Watch nothing go dark.": the tools at work
// in your Cloudflare account run in lanes beside a wall socket marked Subscription with the plug in it. Pull it out (drag,
// click, Enter or Space): a shadow starts across the lanes, stops and falls back, our management reads stopped, the
// three stations below light in turn, and the work runs on. "Plug it back in" resets it. Lanes run only on screen;
// reduced motion keeps them still and moves the plug in one step.
// Markup: [data-plug] holding [data-plug-board] (.pl-lane rows with data-slug, data-jobs="a|b" and a .pl-track),
// .plug-wall with [data-plug-art] (the inline drawing) and [data-plug-pull], [data-plug-mgmt], [data-plug-reset],
// .sequence-step[data-after="stops|runs|stays"] and [data-plug-status] (aria-live).
import { mountPlug } from './plug-pull.js';
import { runLanes } from './plug-lanes.js';

export function setupPlug(root){
  const board = root.querySelector('[data-plug-board]');
  const mgmt = root.querySelector('[data-plug-mgmt]');
  const reset = root.querySelector('[data-plug-reset]');
  const status = root.querySelector('[data-plug-status]');
  const steps = [...root.querySelectorAll('[data-after]')];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const jobs = Object.fromEntries([...board.querySelectorAll('.pl-lane')].map((l) => [l.dataset.slug, l.dataset.jobs.split('|')]));
  runLanes(board, (slug) => jobs[slug], { still });
  // the drawing's own loops (plug.css) play only while the figure is on screen
  new IntersectionObserver(([e]) => root.classList.toggle('is-live', e.isIntersecting)).observe(root);

  let timers = [];
  function onPull(){
    root.classList.add('is-pulled');
    root.classList.remove('is-tested'); void root.offsetWidth; root.classList.add('is-tested');
    mgmt.textContent = 'Our management: stopped';
    // the stations below, in order: management stops, the tools keep running, the source stays
    steps.forEach((s, i) => timers.push(setTimeout(() => s.classList.add(s.dataset.after === 'stops' ? 'is-later' : 'is-on'), still ? 0 : 500 + i * 420)));
    reset.hidden = false;
    status.textContent = 'The plug is out. Our management stops. Your tools keep running, and your source stays in your GitHub.';
  }
  const plug = mountPlug({ wall: root.querySelector('.plug-wall'), art: root.querySelector('[data-plug-art]'), grab: root.querySelector('[data-plug-pull]'), onPull, still });

  reset.addEventListener('click', () => {
    timers.forEach(clearTimeout); timers = [];
    root.classList.remove('is-pulled', 'is-tested');
    steps.forEach((s) => s.classList.remove('is-on', 'is-later'));
    mgmt.textContent = 'Our management: on';
    plug.reset();
    reset.hidden = true;
    root.querySelector('[data-plug-pull]').focus();
    status.textContent = 'The plug is back in.';
  });
}
