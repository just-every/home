// "Reach for a job. It’s already done.": three races, one scoreboard. You never score. A visitor who only
// watches still sees the point: left untouched in view for a moment, the roster fills itself.
import { setupReply } from './races/reply.js';
import { setupReceipt } from './races/receipt.js';
import { setupShift } from './races/shift.js';

export function setupRaces(root){
  const score = root.querySelector('.score');
  const agentsEl = root.querySelector('[data-score-agents]');
  const rematch = root.querySelector('[data-rematch]');
  let agents = 0;
  const onLose = () => {
    agents++;
    agentsEl.textContent = String(agents);
    score.classList.remove('bump'); void score.offsetWidth; score.classList.add('bump');
    if (agents >= 3) score.classList.add('won');
    rematch.hidden = false;
  };
  const races = [
    setupReply(root.querySelector('.race-reply'), { onLose }),
    setupReceipt(root.querySelector('.race-receipt'), { onLose }),
    setupShift(root.querySelector('.race-shift'), { onLose }),
  ];
  // untouched for a moment with the races in view: the open shifts fill themselves, one after another
  let touched = false, wait = 0;
  ['pointerdown', 'focusin', 'input'].forEach((t) => root.addEventListener(t, () => { touched = true; clearTimeout(wait); }, { passive: true }));
  new IntersectionObserver(([e]) => {
    clearTimeout(wait);
    if (e.isIntersecting && !touched) wait = setTimeout(() => { if (!touched) races[2].demo(); }, 2400);
  }, { threshold: 0.6 }).observe(root.querySelector('.race-shift'));
  rematch.addEventListener('click', () => {
    races.forEach((r) => r.reset());
    agents = 0; agentsEl.textContent = '0';
    score.classList.remove('won', 'bump');
    rematch.hidden = true;
  });
}
