// "Directed by you. Owned by {Name}." End credits roll up the page as you scroll: every department and the tools
// that staff it. The roll ends on the title card, which can be saved as a picture (drawn on a canvas here and
// downloaded; nothing is uploaded).
import { DISTRICTS, TOOL_NAMES } from '../home/district-data.js';
import { onName, nameNow } from './name.js';
import { latch } from './latch.js';

const mk = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = text; return el; };

export function setupCredits(){
  const el = document.getElementById('credits');
  const roll = el.querySelector('.cr-roll');
  const card = el.querySelector('.cr-card');
  const title = mk('p', 'cr-title');
  roll.append(mk('p', 'cr-kick', 'Now open'), title);
  DISTRICTS.forEach((d) => {
    const block = mk('div', 'cr-block');
    block.append(mk('p', 'cr-role', d.name));
    const tools = mk('ul', 'cr-tools');
    d.tools.forEach((t) => {
      const li = mk('li');
      const img = mk('img');
      img.src = `/marks/${t}.svg`; img.alt = ''; img.width = 34; img.height = 34; img.loading = 'lazy';
      li.append(img, mk('span', '', TOOL_NAMES[t]));
      tools.append(li);
    });
    block.append(tools);
    roll.append(block);
  });
  // the last credit: every department's lead tool reports up to one name
  const reports = mk('div', 'cr-reports');
  reports.setAttribute('aria-hidden', 'true');
  const marks = mk('p', 'cr-marks');
  DISTRICTS.forEach((d) => {
    const img = mk('img');
    img.src = `/marks/${d.tools[0]}.svg`; img.alt = ''; img.width = 40; img.height = 40; img.loading = 'lazy';
    marks.append(img);
  });
  reports.append(marks, mk('span', 'cr-fork'));
  roll.append(mk('p', 'cr-role cr-last', 'Every decision that matters'), reports, mk('p', 'cr-you', 'You'),
    mk('p', 'cr-you-sub', 'Approves, sends back, decides. Nothing else needs you.'));
  onName((n) => { title.textContent = n || 'Your company'; });

  el.querySelector('.cr-save').addEventListener('click', () => saveCard(nameNow()));

  // every line of the roll is fully lit inside the window's band and gone outside it, crossing on its own (a CSS
  // transition) rather than resting half-faded at the edge wherever the scroll stops
  const lines = [...roll.querySelectorAll('.cr-kick, .cr-title, .cr-role, .cr-tools li, .cr-reports, .cr-you, .cr-you-sub')];
  lines.forEach((l) => l.classList.add('cr-ln'));
  let rh = 0, spans = [];
  const measure = () => {
    rh = roll.offsetHeight;
    const r0 = roll.getBoundingClientRect().top;
    spans = lines.map((l) => { const r = l.getBoundingClientRect(); return [r.top - r0, r.bottom - r0]; });
  };
  addEventListener('resize', () => { rh = 0; });
  onName(() => { rh = 0; });
  const fade = latch(0.5);
  let lastK = -1;
  return {
    el, still: 1,
    update(p, dt){
      if (!rh) measure();
      // the roll opens with the company's name already on screen and ends with "You" at the middle of it
      const vh = el.querySelector('.cr-stage').clientHeight, y0 = vh * 0.22, y1 = vh * 0.62 - rh;
      const y = y0 + (y1 - y0) * Math.min(p / 0.72, 1);
      roll.style.transform = `translateY(${y.toFixed(1)}px)`;
      const top = vh * 0.08, bot = vh * 0.94;
      spans.forEach(([a, b], i) => lines[i].classList.toggle('off', a + y < top || b + y > bot));
      // the roll gives way to the card, in time once the scroll passes the line
      const k = fade(p > 0.78 ? 1 : 0, dt);
      if (k === lastK) return;
      lastK = k;
      const e = k * k * (3 - 2 * k);
      card.style.opacity = e.toFixed(3);
      roll.style.opacity = (1 - e).toFixed(3);
      card.style.visibility = k > 0.01 ? 'visible' : 'hidden';
      card.style.transform = `translateY(${((1 - e) * 18).toFixed(1)}px)`;
    },
  };
}

// the title card as a picture: navy, the wordmark, the two lines and the nine districts' marks
async function saveCard(name){
  const W = 1600, H = 900, n = name || 'Your company';
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  await document.fonts.load('700 120px Inter');
  g.fillStyle = '#0c2152'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(242, 236, 223, .35)'; g.lineWidth = 2; g.strokeRect(36, 36, W - 72, H - 72);
  const d = document.querySelector('#je-logo path').getAttribute('d');
  g.save(); g.translate(W / 2 - 130, 110); g.scale(260 / 800, 260 / 800); g.fillStyle = '#f2ecdf'; g.fill(new Path2D(d), 'evenodd'); g.restore();
  g.textAlign = 'center'; g.fillStyle = '#f2ecdf';
  g.font = '600 64px Inter, system-ui, sans-serif';
  g.fillText('Directed by you.', W / 2, 360);
  let fs = 132;
  g.font = `700 ${fs}px Inter, system-ui, sans-serif`;
  const line = `Owned by ${n}.`;
  while (g.measureText(line).width > W - 200 && fs > 40){ fs -= 4; g.font = `700 ${fs}px Inter, system-ui, sans-serif`; }
  g.fillText(line, W / 2, 360 + 40 + fs);
  const marks = await Promise.all(DISTRICTS.map((x) => new Promise((res) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = `/marks/${x.tools[0]}.svg`;
  })));
  marks.forEach((m, i) => { if (m) g.drawImage(m, W / 2 - 9 * 44 + i * 88 + 10, 700, 68, 68); });
  g.fillStyle = '#e0482b'; g.fillRect(W / 2 - 60, 640, 120, 8);
  const a = document.createElement('a');
  a.download = `${(n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'your-company')}-credits.png`;
  a.href = c.toDataURL('image/png');
  a.click();
}
