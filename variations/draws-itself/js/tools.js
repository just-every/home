// "Every tool, drawn to fit you.": one large tool screen, turned toward you, drawn from its guides to its colours with
// the pen riding the newest line. Scrolling through the section moves from the support desk to invoices to the
// hiring board; the tabs draw any of them at once.
import { makeScreen } from './screen/render.js';
import { WIDE } from './screen/specs.js';
import { PHONE } from './screen/phone.js';
import { penSvg, clearAngle } from '../home/pen.js';

const DRAW = 2.8;   // seconds for a whole screen
const ORDER = ['support', 'invoices', 'hiring'];

export function setupTools({ still }){
  const sec = document.getElementById('tools');
  const stage = document.getElementById('tools-stage');
  const words = sec.querySelector('.sp-words');
  const tabs = [...sec.querySelectorAll('[data-tool]')];
  // wide: the screen turned a little toward you; narrow: the phone screen, one column, square on
  const frame = innerWidth < 760 ? PHONE : WIDE;
  const screen = makeScreen(stage, { tilt: frame === WIDE ? 'matrix(0.99 -0.04 -0.055 0.975 40 40)' : '', frame });
  const pen = document.createElement('div');
  pen.className = 'pen stage-pen';
  pen.innerHTML = penSvg('pen-glow-tools');
  stage.append(pen);
  let tool = null, t0 = 0, playing = false, onScreen = false, third = -1;

  function show(name){
    tool = name;
    tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tool === name)));
    screen.build(frame.tools[name], frame.layout);
    if (still){ screen.set(1); return; }
    screen.set(0);
    t0 = performance.now();
    if (!playing){ playing = true; requestAnimationFrame(tick); }
  }
  function tick(now){
    const v = Math.min((now - t0) / 1000 / DRAW, 1);
    screen.set(v);
    const h = screen.head(), r = stage.getBoundingClientRect();
    if (h && v < 1){
      const a = clearAngle(h[0], h[1], words.getBoundingClientRect(), 336 * 0.78);
      pen.style.transform = `translate3d(${(h[0] - r.left).toFixed(1)}px, ${(h[1] - r.top).toFixed(1)}px, 0) rotate(${a + 38}deg)`;
      pen.classList.add('is-on');
    } else pen.classList.remove('is-on');
    if (v < 1 && onScreen) requestAnimationFrame(tick);
    else playing = false;
  }
  tabs.forEach((b) => b.addEventListener('click', () => show(b.dataset.tool)));

  // which third of the section is on screen picks the tool; entering a new third draws it
  function onScroll(){
    const r = sec.getBoundingClientRect();
    const span = Math.max(r.height - innerHeight, 1);
    const s = Math.min(Math.max(-r.top / span, 0), 0.999);
    const k = Math.floor(s * 3);
    if (k !== third){ third = k; if (onScreen) show(ORDER[k]); }
  }
  new IntersectionObserver(([e]) => {
    const was = onScreen;
    onScreen = e.isIntersecting;
    if (onScreen && !was){ third = -1; onScroll(); }
  }, { threshold: 0.35 }).observe(stage);
  addEventListener('scroll', onScroll, { passive: true });
  show('support');
  if (!still) screen.set(0);
}
