// "You keep the decisions, the code and the keys": three inked drawings that draw themselves as they scroll in. The
// pen lays each one's lines stroke by stroke in the drawing's own order, its colours wash in after the lines and its
// shadow last; side by side they draw one after another, stacked each as it arrives. Still frames and reduced
// motion show them finished.
import { penSvg, clearAngle } from '../home/pen.js';

const SHAPES = 'path, circle, ellipse, line, polyline, polygon, rect';
const clamp = (x) => Math.min(Math.max(x, 0), 1);

// the drawing inline, its ids and style rules made its own so three drawings can share one page
async function inline(fig){
  const name = fig.dataset.art;
  const text = await (await fetch(new URL(`../art/keep/${name}.svg`, import.meta.url))).text();
  const svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
  const ids = [...svg.querySelectorAll('[id]')].map((e) => e.id);
  for (const e of svg.querySelectorAll('[id]')) e.id = `keep-${name}-${e.id}`;
  for (const st of svg.querySelectorAll('style')){
    st.textContent = st.textContent.replace(/#([\w-]+)/g, (m, id) => (ids.includes(id) ? `#keep-${name}-${id}` : m));
  }
  svg.removeAttribute('width'); svg.removeAttribute('height');
  svg.setAttribute('class', 'keep-svg');
  const node = document.importNode(svg, true);
  fig.querySelector('.keep-art').append(node);
  return node;
}

// every mark of a drawing, with its window of the drawing's progress
function plan(svg){
  const shadow = svg.querySelector('[id$="-shadow"]');
  const marks = [...svg.querySelectorAll(SHAPES)].filter((e) => !(shadow && shadow.contains(e)));
  const n = marks.length;
  return {
    shadow,
    marks: marks.map((e, k) => {
      const cs = getComputedStyle(e);
      const stroked = cs.stroke !== 'none' && parseFloat(cs.strokeWidth) > 0;
      const dashed = cs.strokeDasharray !== 'none';
      const filled = cs.fill !== 'none';
      const len = stroked && !dashed && e.getTotalLength ? e.getTotalLength() : 0;
      if (len) e.style.strokeDasharray = `${len.toFixed(2)} ${(len + 1).toFixed(2)}`;
      // the lines over the first two thirds in the drawing's order, the colour after them in the same order
      const s0 = 0.03 + (0.6 * k) / n;
      return { e, len, dashed, filled, stroked, s0, s1: s0 + Math.max(0.035, 3.5 / n), w0: 0.62 + (0.26 * k) / n };
    }),
  };
}

function pose(d, p){
  let head = null;
  for (const m of d.marks){
    const f = clamp((p - m.s0) / (m.s1 - m.s0));
    if (m.len){
      m.e.style.strokeDashoffset = (m.len * (1 - f)).toFixed(2);
      if (f > 0 && f < 1) head = { m, f };
    } else if (m.stroked){
      m.e.style.strokeOpacity = f;
    }
    if (m.filled) m.e.style.fillOpacity = clamp((p - m.w0) / 0.1);
  }
  if (d.shadow) d.shadow.style.opacity = clamp((p - 0.84) / 0.14);
  return head;
}

export function setupKeep({ still }){
  const sec = document.getElementById('keep');
  if (!sec) return;
  const figs = [...sec.querySelectorAll('.keep-fig')];
  const words = sec.querySelector('.sp-words');
  const pen = document.createElement('div');
  pen.className = 'pen stage-pen keep-pen';
  pen.innerHTML = penSvg('pen-glow-keep');
  sec.append(pen);
  // leaving, each drawing with its caption fades out before it reaches the header, so the beat is never seen cut
  // in half under it
  const scrim = document.querySelector('.nav-scrim');
  function leave(){
    const top = scrim.getBoundingClientRect().bottom, span = innerHeight * 0.16;
    for (const f of figs){
      const o = Math.min(Math.max((f.getBoundingClientRect().bottom - top - 12) / span, 0), 1);
      const v = o > 0.999 ? '' : o.toFixed(3);
      if (f.style.opacity !== v) f.style.opacity = v;
    }
  }
  leave();
  addEventListener('scroll', leave, { passive: true });
  addEventListener('resize', leave);
  Promise.all(figs.map(inline)).then((svgs) => {
    const drawings = svgs.map((svg) => ({ svg, ...plan(svg) }));
    if (still){ drawings.forEach((d) => pose(d, 1)); return; }
    drawings.forEach((d) => pose(d, 0));
    let last = '';
    function update(){
      const vh = innerHeight, r = sec.getBoundingClientRect();
      if (r.bottom < -vh || r.top > 2 * vh) return;
      // drawings that share a row draw one after another; a drawing alone in its row draws as it arrives
      const tops = figs.map((f) => Math.round(f.getBoundingClientRect().top));
      let head = null;
      drawings.forEach((d, i) => {
        const row = tops.filter((t) => Math.abs(t - tops[i]) < 4).length;
        const col = tops.slice(0, i).filter((t) => Math.abs(t - tops[i]) < 4).length;
        const enter = row > 1 ? (vh * 0.8 - tops[i]) / (vh * 0.6) : (vh * 0.85 - tops[i]) / (vh * 0.45);
        const h = pose(d, clamp(enter * row - col));
        if (h) head = { ...h, svg: d.svg };
      });
      if (!head){ if (last !== 'off'){ pen.classList.remove('is-on'); last = 'off'; } return; }
      last = 'on';
      const { m, f, svg } = head;
      const q = m.e.getPointAtLength(m.len * f);
      const c = svg.getScreenCTM(), s = r;
      const x = c.a * q.x + c.c * q.y + c.e - s.left, y = c.b * q.x + c.d * q.y + c.f - s.top;
      const a = clearAngle(s.left + x, s.top + y, words.getBoundingClientRect(), 336 * 0.78);
      pen.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${a + 38}deg)`;
      pen.classList.add('is-on');
    }
    update();
    addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
    addEventListener('resize', update);
  });
}
