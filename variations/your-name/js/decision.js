// "One thing needs you today." The company's work runs past on the left, finished by its tools, and none of it stops
// at the owner's desk. One card does: it lands on the desk as the section arrives, addressed to the company, and waits.
// Approve it or send it back and the page answers: the card is stamped, the tools carry the work on one after another,
// the card files itself in the tray, and the desk is clear, with the next decision hours away.
// Reduced motion or ?still=1: the card waits on the desk and the work stands still beside it; the buttons still work.
import { HANDLED, AFTER } from './decision-data.js';

const STILL = new URLSearchParams(location.search).get('still') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const SHOWN = 6;          // rows of finished work on screen
const EVERY = 1700;       // ms between them
const mk = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = text; return el; };
const mark = (slug) => { const i = mk('img'); i.src = `/marks/${slug}.svg`; i.alt = ''; i.width = 24; i.height = 24; return i; };
const hhmm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

function row([slug, tool, text], at){
  const li = mk('li');
  const what = mk('span', 'dc-what');
  what.append(mk('b', '', tool), mk('span', '', text));
  li.append(mk('time', '', hhmm(at)), mark(slug), what, mk('span', 'dc-done', 'Done'));
  return li;
}

export function setupDecision(){
  const el = document.getElementById('decide');
  const list = el.querySelector('.dc-handled');
  const desk = el.querySelector('.dc-desk');
  const card = el.querySelector('.dc-card');
  const after = el.querySelector('.dc-after');
  const stamp = el.querySelector('.dc-stamp');
  const count = el.querySelector('.dc-count');
  const tray = el.querySelector('.dc-tray b');
  const status = el.querySelector('.dc-status');
  const filed = el.querySelector('.dc-filed > span');

  // the work that never reaches the desk
  let clock = 9 * 60 + 2, next = 0;
  const push = () => {
    const li = row(HANDLED[next % HANDLED.length], clock);
    next++; clock += 4 + (next * 7) % 9;
    list.prepend(li);
    while (list.children.length > SHOWN + 1) list.lastElementChild.remove();
    return li;
  };
  for (let k = 0; k < SHOWN; k++) push();
  [...list.children].forEach((li) => li.classList.add('in'));

  let timer = 0, seen = false, timers = [];
  const run = () => {
    if (timer || STILL) return;
    timer = setInterval(() => { const li = push(); requestAnimationFrame(() => requestAnimationFrame(() => li.classList.add('in'))); }, EVERY);
  };
  const stop = () => { clearInterval(timer); timer = 0; };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting){
      run();
      // the card lands on the desk the first time the section is well in view
      if (!seen && e.intersectionRatio > 0.3){ seen = true; desk.dataset.state = 'waiting'; }
    } else stop();
  }, { threshold: [0, 0.3, 0.6] }).observe(el);
  if (STILL){ seen = true; desk.dataset.state = 'waiting'; }

  function answer(kind){
    if (desk.dataset.state !== 'waiting') return;
    desk.dataset.state = kind;
    stamp.textContent = kind === 'yes' ? 'Approved by you' : 'Sent back by you';
    count.textContent = 'Nothing waiting';
    after.replaceChildren();
    const steps = AFTER[kind];
    const gap = STILL ? 0 : 650;
    steps.forEach((s, k) => timers.push(setTimeout(() => {
      const li = row(s, clock + k);
      after.append(li);
      requestAnimationFrame(() => li.classList.add('in'));
    }, 450 + k * gap)));
    timers.push(setTimeout(() => {
      // the card and the work under it fold away from their own heights (css: the phone closes them up)
      card.style.setProperty('--h', `${card.offsetHeight}px`);
      after.style.setProperty('--h', `${after.offsetHeight}px`);
      void desk.offsetHeight;
      desk.dataset.state = 'filed';
      tray.textContent = '1';
      filed.textContent = kind === 'yes' ? 'Grace’s refund · approved by you' : 'Grace’s refund · sent back by you';
      status.textContent = kind === 'yes' ? 'Approved. The work carried on without you.' : 'Sent back. The work carried on without you.';
    }, STILL ? 600 : 450 + steps.length * gap + 900));
  }
  card.querySelector('.dc-yes').addEventListener('click', () => answer('yes'));
  card.querySelector('.dc-no').addEventListener('click', () => answer('no'));

  return {
    // the review strip's replay: the card comes back to the desk, waiting
    replay(){
      timers.forEach(clearTimeout); timers = [];
      after.replaceChildren();
      card.style.removeProperty('--h'); after.style.removeProperty('--h');
      tray.textContent = '0';
      filed.textContent = '';
      count.textContent = '1 waiting';
      status.textContent = '';
      desk.dataset.state = 'away';
      requestAnimationFrame(() => requestAnimationFrame(() => { desk.dataset.state = 'waiting'; }));
    },
  };
}
