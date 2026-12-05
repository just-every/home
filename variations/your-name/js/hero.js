// The giant name field. Every character tells the world to ink one more district (home/stage.js); Enter lifts the
// camera over the hall and the name is remembered (name.js). The caret is the wordmark's underscore, drawn after the
// text (or after the placeholder while the field is empty). A shared link (?co=Acme) opens already named.
import { stage } from '../home/stage.js';
import { readName, showName, keepName } from './name.js';

const root = document.documentElement;
const form = document.getElementById('name-form');
const input = document.getElementById('co');
const field = form.querySelector('.name-field');
const measure = form.querySelector('.name-measure');
const caret = form.querySelector('.name-caret');
const share = form.querySelector('[data-act="share"]');
const go = form.querySelector('.name-go');
const ask = document.querySelector('.ask');

// the text at a size that fits the field: the caret sits right after it. Named, the name is a headline of its own
// (.named-name): set as large as fits on one line, down to 60% of that, and past that it wraps.
function fit(){
  const text = input.value || input.placeholder;
  measure.textContent = text;
  root.style.setProperty('--go-w', go.offsetWidth + 'px');
  const cs = getComputedStyle(input);
  const base = parseFloat(getComputedStyle(measure).fontSize);   // the measure is always set at the full size
  const w = measure.offsetWidth;
  const padR = root.classList.contains('has-text') ? go.offsetWidth + 24 : parseFloat(cs.paddingRight);
  const avail = field.clientWidth - parseFloat(cs.paddingLeft) - padR - caret.offsetWidth;
  const fs = Math.max(Math.min(base, base * avail / Math.max(w, 1)), innerWidth < 760 ? 15 : 22);
  field.style.setProperty('--fs', fs.toFixed(1) + 'px');
  caret.style.transform = `translateX(${(w * fs / base).toFixed(1)}px)`;
  const nfs = Math.max(Math.min(base, base * form.clientWidth / Math.max(w, 1)), base * 0.6);
  form.style.setProperty('--nfs', nfs.toFixed(1) + 'px');
  root.style.setProperty('--ask-h', ask.offsetHeight + 'px');
}

function named(on){
  stage.lifted = on;
  root.classList.toggle('is-named', on);
  // once named, the ask has gone: plates may hang where it was, and the paper is cleared round the name alone
  ask.toggleAttribute('data-avoid', !on);
  ask.classList.toggle('clear-box', !on);
  form.classList.toggle('clear-box', !on);
}

let holdT = 0;
function changed(fromUser = true){
  const v = input.value;
  stage.len = v.length;
  stage.name = v;
  if (fromUser){
    stage.keys++;
    // the caret holds still while letters arrive, and blinks again when they stop
    caret.classList.add('hold');
    clearTimeout(holdT);
    holdT = setTimeout(() => caret.classList.remove('hold'), 700);
  }
  root.classList.toggle('has-text', v.trim().length > 0);
  showName(v);
  keepName(v);
  // cleared: the camera comes back down to the empty hall
  if (!v.trim() && stage.lifted) named(false);
  fit();
}

input.addEventListener('input', () => changed());
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!input.value.trim()){ input.focus(); field.classList.remove('nudge'); void field.offsetWidth; field.classList.add('nudge'); return; }
  keepName(input.value, true);
  named(true);
  input.blur();
});
input.addEventListener('focus', () => root.classList.add('typing'));
input.addEventListener('blur', () => root.classList.remove('typing'));

// back to the field, the name selected for retyping; Enter puts the new name to work
form.querySelector('[data-act="edit"]').addEventListener('click', () => { named(false); fit(); input.focus(); input.select(); });
share.addEventListener('click', async () => {
  keepName(input.value, true);
  const label = share.textContent;
  try { await navigator.clipboard.writeText(location.href); share.textContent = 'Link copied'; }
  catch { share.textContent = 'Copy the address bar'; }
  setTimeout(() => { share.textContent = label; }, 1800);
});

// a printable key anywhere on the landing goes into the field, so typing works without clicking first
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return;
  const t = e.target;
  if (t && (t.closest('input, textarea, select, button, a, [contenteditable]'))) return;
  if (scrollY > innerHeight * 0.3) return;
  input.focus();
});
document.getElementById('scene').addEventListener('click', () => { if (!stage.lifted && scrollY < innerHeight * 0.3) input.focus(); });

// type a name into the field one letter at a time, then press Enter (the Review strip's replay)
let playing = 0;
export function replayTyping(name){
  const run = ++playing;
  scrollTo({ top: 0, behavior: 'instant' });
  input.value = '';
  changed(false);
  named(false);
  const letters = [...name];
  let i = 0;
  const step = () => {
    if (run !== playing) return;
    if (i < letters.length){
      input.value += letters[i++];
      changed();
      setTimeout(step, 170);
    } else setTimeout(() => { if (run === playing) form.requestSubmit(); }, 650);
  };
  setTimeout(step, 900);
}

// arrival: a shared link or a remembered name opens the hall already named
const first = readName();
if (first){
  input.value = first;
  stage.instant = true;
  changed(false);
  named(true);
} else {
  changed(false);
  if (matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
}
document.fonts.ready.then(fit);
addEventListener('resize', fit);
