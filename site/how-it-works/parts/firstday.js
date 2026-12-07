// The first day (firstday.css): the page's four stations as an example you walk through.
// You press "Sign in", then "Approve" (the access grant). The agents' part then runs by itself: each tool's tab closes
// and falls onto a desk drawn in your account, which takes the tool's colour and mark. Then one need lands on your desk;
// "Approve" clears it, and the day can be shown again. Reduced motion: the desks come up at once, nothing flies.
// Markup: [data-firstday] holding .fd-step x4 (each with .fd-act; buttons [data-fd="sign-in|grant|need"] and .fd-did),
// .fd-tab[data-slug] and .fd-desk[data-slug] (style --c), .fd-note, .fd-need, .fd-clear, [data-fd-again] and
// [data-fd-status] (aria-live). The day is an example: nothing here signs anyone in or grants anything.
import { DEFS, deskMarkup } from './desk-art.js';

const PAUSE_MS = 380;    // between one tab and the next
const FALL_MS = 760;     // a tab's flight to its desk

export function setupFirstDay(root){
  const steps = [...root.querySelectorAll('.fd-step')];
  const tabs = [...root.querySelectorAll('.fd-tab')];
  const desks = [...root.querySelectorAll('.fd-desk')];
  const setup = root.querySelector('.fd-setup');
  const note = root.querySelector('.fd-note');
  const need = root.querySelector('.fd-need');
  const clear = root.querySelector('.fd-clear');
  const again = root.querySelector('[data-fd-again]');
  const status = root.querySelector('[data-fd-status]');
  const btn = (k) => root.querySelector(`[data-fd="${k}"]`);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const names = tabs.map((t) => t.querySelector('img').alt || t.dataset.name);
  let at = 1, run = 0;

  steps[2].tabIndex = -1;
  if (!document.getElementById('fd-hatch')) document.body.insertAdjacentHTML('afterbegin', DEFS);
  desks.forEach((d, i) => { d.innerHTML = deskMarkup({ slug: d.dataset.slug, pastel: d.dataset.pastel }, i + 3); });

  const wait = (ms, id) => new Promise((ok) => setTimeout(() => ok(id === run), reduced.matches ? 0 : ms));

  function set(n){
    at = n;
    steps.forEach((li, i) => {
      li.classList.toggle('is-now', i + 1 === n);
      li.classList.toggle('is-done', i + 1 < n);
      li.classList.toggle('is-later', i + 1 > n);
      li.querySelectorAll('.fd-act button').forEach((b) => { b.disabled = i + 1 !== n; });
    });
  }
  function done(key){
    const b = btn(key);
    b.hidden = true;
    b.parentElement.querySelector('.fd-did').hidden = false;
  }

  // a tab closes and its card falls onto its desk, which comes up in the tool's colour
  async function fall(i, id){
    const tab = tabs[i], desk = desks[i];
    tab.classList.add('is-press');
    if (!(await wait(160, id))) return false;
    if (!reduced.matches){
      const box = setup.getBoundingClientRect(), a = tab.getBoundingClientRect(), d = desk.getBoundingClientRect();
      const chip = document.createElement('span');
      chip.className = 'fd-chip';
      chip.style.setProperty('--c', tab.style.getPropertyValue('--c'));
      chip.append(tab.querySelector('img').cloneNode());
      setup.append(chip);
      const x0 = a.left - box.left + a.width / 2 - chip.offsetWidth / 2, y0 = a.top - box.top;
      const x1 = d.left - box.left + d.width * 0.5 - chip.offsetWidth / 2, y1 = d.top - box.top + d.height * 0.3;
      const spin = i % 2 ? 160 : -160;
      tab.classList.add('is-shut');
      await chip.animate([
        { transform: `translate(${x0}px, ${y0}px) rotate(0deg) scale(1)` },
        { transform: `translate(${(x0 + x1) / 2}px, ${y0 + (y1 - y0) * 0.25}px) rotate(${spin / 2}deg) scale(.85)`, offset: 0.4 },
        { transform: `translate(${x1}px, ${y1}px) rotate(${spin}deg) scale(.45)`, opacity: 0.2 },
      ], { duration: FALL_MS, easing: 'cubic-bezier(.45, 0, .7, 1)', fill: 'forwards' }).finished.catch(() => {});
      chip.remove();
      if (id !== run) return false;
    } else tab.classList.add('is-shut');
    desk.classList.add('is-up');
    return true;
  }

  async function setUp(id){
    for (let i = 0; i < tabs.length; i++){
      note.textContent = `Setting up ${names[i]}`;
      if (!(await fall(i, id))) return;
      if (!(await wait(PAUSE_MS, id))) return;
    }
    note.textContent = `${names.slice(0, -1).join(', ')} and ${names.at(-1)} are set up`;
    set(4);
    need.hidden = false;
    need.classList.add('is-arriving'); void need.offsetWidth; need.classList.remove('is-arriving');
    status.textContent = `${note.textContent} in your account. One need is on your desk: Lamp asks you to approve a change to the public page.`;
    btn('need').focus({ preventScroll: true });
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const key = b.dataset.fd;
    if (key === 'sign-in' && at === 1){
      done('sign-in'); set(2);
      status.textContent = 'Signed in. Next, you grant access.';
      btn('grant').focus({ preventScroll: true });
    } else if (key === 'grant' && at === 2){
      done('grant'); set(3);
      status.textContent = `Access granted. Agents set up ${names.slice(0, -1).join(', ')} and ${names.at(-1)}, one helper per tool.`;
      steps[2].focus({ preventScroll: true });   // the pressed button is spent; the setup station holds the place
      setUp(run);
    } else if (key === 'need' && at === 4){
      need.hidden = true; clear.hidden = false; set(5);
      status.textContent = 'Approved. Your desk is clear.';
      again.hidden = false;
      again.focus({ preventScroll: true });
    } else if (b.matches('[data-fd-again]')) reset(true);
  });

  function reset(announce){
    run++;
    setup.querySelectorAll('.fd-chip').forEach((c) => c.remove());
    tabs.forEach((t) => t.classList.remove('is-press', 'is-shut'));
    desks.forEach((d) => d.classList.remove('is-up'));
    ['sign-in', 'grant'].forEach((k) => { const b = btn(k); b.hidden = false; b.parentElement.querySelector('.fd-did').hidden = true; });
    note.textContent = 'Waiting for your access';
    need.hidden = true; clear.hidden = true; again.hidden = true;
    set(1);
    if (announce){
      status.textContent = 'The first day starts again.';
      btn('sign-in').focus({ preventScroll: true });
    }
  }
  reset(false);
}
