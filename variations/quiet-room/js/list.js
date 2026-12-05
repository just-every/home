// "You know the list.": your own list written on a pad on a clipboard (kept in this browser only). Every line
// shows the desk that takes it (jobs.js reads the words); a new line is written out letter by letter and its desk
// stamps on beside it. The small fixed card that follows you down the page carries the same list, each later
// section taking some off.
import { STARTER, wash } from './crowd-data.js';
import { deskFor } from './jobs.js';

const KEY = 'quiet-room-list';
const MAX = 8;
const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(v) && v.length) return v.slice(0, MAX); } catch { /* none stored */ } return STARTER.slice(); };
const save = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* private mode: it lasts as long as the page */ } };

export function setupList({ still } = {}){
  const pile = document.getElementById('pile'), form = document.getElementById('list-add'), input = document.getElementById('list-input');
  const note = document.getElementById('list-note'), pad = document.getElementById('pad');
  const card = document.getElementById('listcard'), lc = document.getElementById('lc-items');
  let items = load();
  const listeners = [];
  const changed = () => { save(items); renderCard(); listeners.forEach((f) => f()); };

  function line(text, k){
    const li = document.createElement('li');
    li.style.setProperty('--k', k);
    const t = deskFor(text);
    li.innerHTML = `<span class="bx" aria-hidden="true"></span><span class="tx"></span><span class="to"><span class="mkc"></span><b></b></span><button class="rm" type="button" aria-label="Take this line off">&times;</button>`;
    li.querySelector('.tx').textContent = text;
    const to = li.querySelector('.to'), b = to.querySelector('b'), m = to.querySelector('.mkc');
    if (t){
      to.style.setProperty('--c', wash(t.pastel, 0.75));
      to.title = `${t.name}: ${t.fn}`;
      b.textContent = t.name;
      const img = document.createElement('img'); img.src = `/marks/${t.slug}.svg`; img.alt = ''; img.width = 18; img.height = 18; m.appendChild(img);
    } else {
      to.classList.add('fresh'); to.title = 'A desk of its own'; b.textContent = 'New desk'; m.textContent = '+';
    }
    li.dataset.text = text;
    return { li, t };
  }
  function render(){
    pile.textContent = '';
    items.forEach((text, k) => pile.appendChild(line(text, k).li));
  }
  function renderCard(){
    lc.textContent = '';
    items.forEach((text) => { const li = document.createElement('li'); li.textContent = text; lc.appendChild(li); });
    card.style.setProperty('--n', items.length);
    pad.style.setProperty('--n', items.length);
    removed = -1;
  }

  // a new line is written out, then its desk stamps on
  let writing = 0;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = input.value.trim().replace(/\s+/g, ' ').slice(0, 48);
    if (!v) return;
    if (items.length >= MAX){ note.textContent = 'That is plenty. Imagine it gone.'; return; }
    items.push(v); input.value = '';
    const { li, t } = line(v, 0);
    li.classList.add('new');
    const tx = li.querySelector('.tx');
    tx.textContent = '';
    pile.appendChild(li);
    clearInterval(writing);
    let n = 0;
    const done = () => { clearInterval(writing); tx.textContent = v; li.classList.add('stamped'); };
    if (still) done();
    else writing = setInterval(() => { n += 1; tx.textContent = v.slice(0, n); if (n >= v.length) done(); }, 26);
    note.textContent = t ? `${t.name} takes that one: ${t.fn}.` : 'No desk for that yet. It gets one of its own.';
    changed();
  });
  pile.addEventListener('click', (e) => {
    const b = e.target.closest('.rm');
    if (!b) return;
    const li = b.closest('li'), i = [...pile.children].indexOf(li);
    if (i < 0) return;
    items.splice(i, 1);
    li.classList.add('gone');
    setTimeout(() => { li.remove(); if (!items.length){ items = STARTER.slice(0, 3); render(); pad.classList.add('seen'); } }, still ? 0 : 320);
    note.textContent = 'Off the list.';
    changed();
  });
  // the first time the pad comes into view, every line's desk stamps on in turn
  new IntersectionObserver((e, o) => { if (e.some((x) => x.isIntersecting)){ pad.classList.add('seen'); o.disconnect(); } }, { threshold: 0.35 }).observe(pad);

  // how much has come off (0 to 1): the first k items are struck through, one at a time
  let removed = -1;
  function set(frac, show){
    card.classList.toggle('on', show);
    const n = items.length, k = frac >= 1 ? n : Math.min(Math.floor(frac * n), n - 1);
    if (k === removed) return;
    removed = k;
    [...lc.children].forEach((li, i) => li.classList.toggle('done', i < k));
    card.classList.toggle('empty', k >= n);
    card.querySelector('.lc-title').dataset.left = String(n - k);
  }
  render(); renderCard();
  return { set, items: () => items, onChange: (f) => listeners.push(f) };
}
