// The company's name: it lives only in this browser, in the address (?co=) and in localStorage, and is sent nowhere.
// Every place the page shows it is a [data-co] element filled with textContent (never markup).
const KEY = 'justevery-co';
const MAX = 40;
const subs = new Set();
let current = '';

const clean = (s) => (s || '').replace(/\s+/g, ' ').trim().slice(0, MAX);

export function readName(){
  const q = new URLSearchParams(location.search);
  if (q.has('co')) return clean(q.get('co'));
  try { return clean(localStorage.getItem(KEY)); } catch { return ''; }
}

// the possessive the way a person writes it: "Acme’s", "Atlas Bikes’"
export const possessive = (n) => (/s$/i.test(n) ? `${n}’` : `${n}’s`);

const FORMS = {
  name: (n) => n || 'Your company',
  'name-lc': (n) => n || 'your company',
  poss: (n) => (n ? possessive(n) : 'Your company’s'),
  'poss-lc': (n) => (n ? possessive(n) : 'your company’s'),
};

export function showName(raw){
  const n = clean(raw);
  if (n === current && document.documentElement.dataset.coShown) return;
  current = n;
  document.documentElement.dataset.coShown = '1';
  document.querySelectorAll('[data-co]').forEach((el) => {
    const f = FORMS[el.dataset.co] || FORMS.name;
    const text = f(n);
    if (el.textContent !== text) el.textContent = text;
  });
  subs.forEach((fn) => fn(n));
}
export const nameNow = () => current;
export const onName = (fn) => { subs.add(fn); fn(current); };

// remembered in the address and in this browser; a short pause after typing, so history is not rewritten per key
let timer = 0;
export function keepName(raw, now = false){
  clearTimeout(timer);
  const write = () => {
    const n = clean(raw);
    const u = new URL(location.href);
    if (n) u.searchParams.set('co', n); else u.searchParams.delete('co');
    history.replaceState(history.state, '', u);
    try { if (n) localStorage.setItem(KEY, n); else localStorage.removeItem(KEY); } catch { /* storage off: the address still carries it */ }
  };
  if (now) write(); else timer = setTimeout(write, 350);
}
