// "Every tile is a job, done": the field's tiles up close, each a real card. Its face asks for a job; touch it and it
// turns over a beat after its neighbours to show the job finished, step by step. One turns over to a decision instead:
// the only thing that waits for you, which the page comes back to below.
import { STILL, SMALL } from './config.js';
import { JOBS } from './jobs-data.js';

const COLS = () => (innerWidth <= 760 ? 2 : innerWidth <= 1180 ? 4 : 6);   // as the wall's CSS shows six, eight or twelve
const TICK = '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12"/><path d="M6.6 12.4l3.6 3.6 7.2-7.8"/></svg>';

function card(job, tool) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'job' + (job.wait ? ' is-wait' : '');
  el.style.setProperty('--pastel', tool.pastel); el.style.setProperty('--accent', tool.accent);
  el.setAttribute('aria-label', job.wait ? `${tool.name}: ${job.ask}. ${job.wait}. Waiting for your yes.` : `${tool.name}: ${job.ask}. Done: ${job.done}.`);
  const mark = `/marks/${tool.slug}.svg`;
  const back = job.wait
    ? `<b>${job.wait}</b><ul>${job.steps.map((s) => `<li>${s}</li>`).join('')}</ul><span class="state wait">Waiting for your yes</span>`
    : `<b>${job.done}</b><ul>${job.steps.map((s) => `<li>${s}</li>`).join('')}</ul><span class="state">Done ${TICK}</span>`;
  el.innerHTML = `<span class="card" aria-hidden="true">
    <span class="face rest"><span class="mark"><img src="${mark}" alt=""></span><i>${tool.name}</i><b>${job.ask}</b><span class="box"></span></span>
    <span class="face fin"><span class="head"><span class="medal"><img src="${mark}" alt=""></span><i>${tool.name}</i></span>${back}</span>
    <span class="edge l"></span><span class="edge r"></span>
  </span>`;
  return el;
}

export function wireJobs(wall, tools) {
  const cols = COLS();
  wall.style.setProperty('--cols', cols);
  const tiles = JOBS.map((j) => card(j, tools.find((t) => t.slug === j.tool)));
  wall.replaceChildren(...tiles);

  const pos = (i) => [i % cols, Math.floor(i / cols)];
  // where a card rests. Wide: on its ask, and a touch turns it to the finished job for a while. Phone: once the first
  // wave has run, on the finished job (its steps and its tick, as the wide wall shows them), and a tap turns it back to
  // its ask for a while.
  const settled = SMALL;
  function turn(i, delay, down) {
    const el = tiles[i];
    if (el.classList.contains('down') === down) return;
    el.style.setProperty('--delay', delay + 'ms');
    el.classList.toggle('down', down);
    clearTimeout(el._back);
    if (STILL || down === settled) return;
    el._back = setTimeout(() => { el.classList.toggle('down', settled); el.style.setProperty('--delay', '0ms'); }, 9000 + delay + Math.random() * 3000);
  }
  function ripple(i, reach = 2.6) {
    const [x, y] = pos(i), down = settled ? !tiles[i].classList.contains('down') : true;
    tiles.forEach((_, k) => { const [a, b] = pos(k); const d = Math.hypot(a - x, (b - y) * 1.15); if (d <= reach) turn(k, d * 85, down); });
  }
  tiles.forEach((el, i) => {
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !settled) ripple(i); });
    el.addEventListener('click', () => ripple(i, settled ? 1.2 : 4));
  });

  const wave = (k) => turn(k, 120 + pos(k)[0] * 90 + pos(k)[1] * 60, true);
  if (STILL) { tiles.forEach((_, k) => turn(k, 0, true)); return; }

  // on first sight, a wave runs once from the left so the wall says what it does (on a phone, as soon as a fifth of the
  // wall is in view, since the wall is taller than the screen)
  let shown = false;
  new IntersectionObserver((es) => {
    if (!shown && es[0].isIntersecting) { shown = true; setTimeout(() => tiles.forEach((_, k) => wave(k)), 350); }
  }, { threshold: SMALL ? 0.2 : 0.55 }).observe(wall);
}
