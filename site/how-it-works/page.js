// How it works: the first-day example, and the step rail.
import { setupFirstDay } from './parts/firstday.js';

document.querySelectorAll('[data-firstday]').forEach(setupFirstDay);

// How it works: the step rail. The step being read is marked in the rail (its number filled) and in the list,
// and the rail's rule fills as you go.
const steps = [...document.querySelectorAll('.steps-layout .step')];
const rail = document.querySelector('.rail');
if (steps.length && rail) {
  const links = new Map([...rail.querySelectorAll('a')].map((a) => [a.getAttribute('href').slice(1), a]));
  const list = rail.querySelector('ol');
  let current = null;
  const set = (step) => {
    if (!step || current === step) return;
    current = step;
    steps.forEach((s) => s.classList.toggle('is-current', s === step));
    links.forEach((a, id) => {
      const on = id === step.id;
      a.classList.toggle('is-current', on);
      if (on) { a.setAttribute('aria-current', 'step'); if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: a.offsetLeft - 16 }); } else a.removeAttribute('aria-current');
    });
    list.style.setProperty('--p', String(steps.indexOf(step) / (steps.length - 1)));
  };
  let frame = 0;
  const markCurrent = () => {
    frame = 0;
    const readingLine = innerHeight * 0.4;
    set(steps.findLast((step) => step.getBoundingClientRect().top <= readingLine) ?? steps[0]);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(markCurrent);
  };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);

  const hash = location.hash ? document.getElementById(location.hash.slice(1)) : null;
  if (hash && hash.classList.contains('step')) set(hash);
  else markCurrent();
}
