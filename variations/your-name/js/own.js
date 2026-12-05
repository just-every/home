// "{Name} owns every line of it." The tools' source runs up an editor panel; every line that crosses the vermilion
// press line takes the company's name in its owner column, the way a blame view shows who a line belongs to, and the
// panel's tab shows whose file is passing. Beside it, the register of tools signs each one over to the company as its
// file goes through. At the end the deed engraves itself over the code: its frame draws round, each row prints in,
// and the seal is pressed.
import { onName } from './name.js';
import { LICENCE_ROWS, licenceRows } from './own-licence.js';
import { FILES, highlight } from './own-code.js';
import { TOOL_NAMES } from '../home/district-data.js';
import { latch } from './latch.js';

const mk = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = text; return el; };
const mark = (slug, size) => { const i = mk('img'); i.src = `/marks/${slug}.svg`; i.alt = ''; i.width = size; i.height = size; return i; };
const initial = (n) => (Array.from((n || 'Your company').trim())[0] || 'Y').toUpperCase();
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
export function setupOwn(){
  const el = document.getElementById('own');
  const view = el.querySelector('.own-view');
  const box = el.querySelector('.own-lines');
  const stage = el.querySelector('.own-stage');
  const tab = el.querySelector('.own-tab');
  const reg = el.querySelector('.own-reg');
  const whos = [], monos = [], rows = [], heads = [];
  let nameShown = '', skip = 0, lastY = null;

  function line(n, fill){
    const row = mk('div', 'ln');
    const who = mk('span', 'ln-who');
    const mono = mk('i');
    const name = mk('span');
    who.append(mono, name);
    const code = mk('span', 'ln-code');
    fill(code);
    row.append(who, mk('span', 'ln-no', String(n)), code);
    box.append(row);
    rows.push(row);
    whos.push(name); monos.push(mono);
    return code;
  }
  function header(f, ...parts){
    const head = mk('div', 'ln ln-file');
    head.append(...parts);
    box.append(head);
    heads.push({ at: rows.length, f });
    rows.push(head);
  }

  // the run opens on the licence, already the company's, above the press line
  header(-1, mk('b', '', 'LICENSE'), mk('span', '', 'every repository'));
  const licence = Array.from({ length: LICENCE_ROWS }, (_, i) => { const c = line(i + 1, () => {}); c.classList.add('tk-c'); return c; });
  // then every file goes through the press line, and round again so the run is long enough to scroll through; line
  // numbers carry on as a long file would
  for (let k = 0; k < 2; k++){
    FILES.forEach(([slug, , path, code], f) => {
      header(f, mark(slug, 18), mk('b', '', TOOL_NAMES[slug]), mk('span', '', `${slug}/${path}`));
      let n = 12 + f * 37 + k * 240;
      [...code, ''].forEach((c) => line(n++, (el) => el.append(highlight(c))));
    });
  }

  // the register: one row per tool, signed over as its file passes the press line
  const signs = [];
  const regRows = FILES.map(([slug, dept]) => {
    const li = mk('li');
    const who = mk('span', 'rg-who');
    const sign = mk('b');
    who.append(mk('span', '', 'Owner '), sign);
    li.append(mark(slug, 30), mk('span', 'rg-tool', TOOL_NAMES[slug]), mk('span', 'rg-dept', dept), who, mk('span', 'rg-tick'));
    reg.append(li);
    signs.push(sign);
    return li;
  });
  const firstRow = FILES.map((_, f) => heads.find((h) => h.f === f).at + 1);

  // the deed: dated today, the tools it covers in a row of marks, and a seal with the company's initial
  el.querySelector('.deed-date').textContent = `Dated ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`;
  const tools = el.querySelector('.deed-tools');
  FILES.forEach(([slug]) => tools.append(mark(slug, 30)));
  tools.append(mk('span', '', 'and every tool after them'));
  const seal = el.querySelector('[data-co-initial]');

  const tabMark = tab.querySelector('img');
  const tabPath = tab.querySelector('.own-tab-path');
  onName((n) => {
    const t = n || 'Your company', i = initial(n);
    whos.forEach((w) => { w.textContent = t; });
    monos.forEach((m) => { m.textContent = i; });
    signs.forEach((s) => { s.textContent = t; });
    seal.textContent = i;
    nameShown = n;
    refit();
  });
  function refit(){ fitWho(); fitLicence(); }
  // the licence wraps by word into the code column (own-licence.js)
  function fitLicence(){
    const c = licence[0];
    const cs = getComputedStyle(c);
    const rows = licenceRows(nameShown, c.clientWidth - 2, `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`);
    licence.forEach((l, i) => { l.textContent = rows[i] || ''; });
    // the spare rows sit at the top of the file, above the view: the run opens on the licence's first line
    skip = rows.findIndex((r) => r);
    lastY = null;
  }
  // the owner column shows the name where it fits, and only the monogram where it would not
  function fitWho(){
    box.classList.remove('mono-only');
    const w = whos[0];
    box.classList.toggle('mono-only', w.scrollWidth > w.clientWidth + 1);
  }
  document.fonts?.ready.then(refit);
  addEventListener('resize', refit);

  const pressEl = el.querySelector('.own-press');
  let owned = 0, lh = 0, file = -2, viewH = 0, pressY = 0, lastE = -1;
  const engrave = latch(1.6, 0.4);   // engraves at reading pace, clears quickly when scrolled back
  return {
    el, still: 0.95,
    update(p, dt){
      if (!lh) lh = rows[1].offsetHeight || 30;
      // the press line sits on a row boundary about 55% down the panel
      const vh = view.clientHeight;
      if (vh !== viewH){ viewH = vh; pressY = Math.round(vh * 0.55 / lh) * lh; pressEl.style.top = `${pressY}px`; }
      // the code feeds through a row at a time, like paper through a press: each row holds still under the line, then
      // slides up with an ease, so the line rests between rows and never strikes through one
      const t = Math.max((rows.length - skip) * lh - vh, 0) / lh * Math.min(p / 0.72, 1);
      const fr = t - Math.floor(t), e = Math.min(Math.max((fr - 0.68) / 0.32, 0), 1);
      const y = lh * (skip + Math.floor(t) + e * e * (3 - 2 * e));
      if (y !== lastY){ lastY = y; box.style.transform = `translateY(${(-y).toFixed(1)}px)`; }
      // every line above the press line is owned, and once the run is over, all of them
      const press = Math.round((y + pressY) / lh);
      const want = p >= 0.72 ? rows.length : Math.min(rows.length, Math.max(0, press));
      if (want !== owned){
        const [a, b, on] = want > owned ? [owned, want, true] : [want, owned, false];
        for (let i = a; i < b; i++) rows[i].classList.toggle('mine', on);
        owned = want;
        regRows.forEach((li, f) => li.classList.toggle('signed', owned > firstRow[f]));
      }
      // the tab names the file whose lines are passing the press line
      let f = -1;
      for (const h of heads){ if (h.at <= press) f = h.f; else break; }
      if (f !== file){
        file = f;
        tabMark.hidden = f < 0;
        if (f < 0) tabPath.textContent = 'LICENSE';
        else {
          const [slug, , path] = FILES[f];
          tabMark.src = `/marks/${slug}.svg`;
          tabPath.textContent = `${slug}/${path}`;
        }
      }
      // the deed engraves over the code, which steps back behind it
      // (in time once the scroll passes the line, so it never rests half-engraved)
      const d = engrave(p > 0.62 ? 1 : 0, dt);
      if (d !== lastE){ lastE = d; stage.style.setProperty('--e', d.toFixed(3)); }
    },
  };
}
