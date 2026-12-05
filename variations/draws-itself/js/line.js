// "Start with a line.": scrolled, one sentence is written on a vermilion rule; the rule runs out into a horizon, and
// a single desk draws itself out of it, large: construction to both vanishing points, ink, hatching, the tool's mark
// stamped on, colour last. At the end the rest of its district draws itself behind it. From the section's first
// frame the page is already a drawing: a pencil horizon with its two vanishing points, and, as the request is typed,
// the desk and its district laid in light pencil, so the desk then inks over its own under-drawing.
import { camera, deskDrawing, renderScene } from './persp.js';
import { penSvg, clearAngle } from '../home/pen.js';

const NS = 'http://www.w3.org/2000/svg';
const ASK = 'Answer my customers';

export function setupLine({ still }){
  const sec = document.getElementById('line');
  const stage = document.getElementById('line-stage');
  const words = sec.querySelector('.sp-words');
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'line-svg');
  stage.append(svg);
  const pen = document.createElement('div');
  pen.className = 'pen stage-pen';
  pen.innerHTML = penSvg('pen-glow-line');
  stage.append(pen);
  let set = () => {}, head = () => null, W = 0, H = 0;

  function build(){
    W = stage.clientWidth; H = stage.clientHeight;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.replaceChildren();
    const narrow = W < 640;
    const hy = H * (narrow ? 0.4 : 0.42);
    // the phone draws the desk a little smaller, so more of its district stands whole in the narrow frame behind it
    const F = Math.min(W * (narrow ? 0.84 : 0.62), ((H - hy) - 30) * 1.45);
    // the phone looks down from a little higher, so the desk and its district reach down the tall frame
    const cam = camera({ yaw: 0.72, eye: [2.9, narrow ? 4.3 : 2.35, 3.3], F, cx: W * (narrow ? 0.5 : 0.56), cy: hy });
    const g = (cls) => { const e = document.createElementNS(NS, 'g'); e.setAttribute('class', cls); svg.append(e); return e; };
    // the sentence and its rule
    const ask = g('line-ask');
    const tx = document.createElementNS(NS, 'text');
    const x0 = narrow ? 20 : sec.querySelector('h2').getBoundingClientRect().left;
    tx.setAttribute('x', x0); tx.setAttribute('y', hy - 16);
    tx.setAttribute('class', 'line-ask-text');
    ask.append(tx);
    tx.textContent = ASK;
    const perChar = (tx.getComputedTextLength() + 14) / ASK.length;
    const rule = document.createElementNS(NS, 'line');
    rule.setAttribute('y1', hy); rule.setAttribute('y2', hy); rule.setAttribute('class', 'line-rule');
    ask.append(rule);
    // the district behind (drawn last) and the desk in front, rendered as one scene so nearer parts hide farther ones
    const scene = g('line-desks');
    // the district behind the desk: on a wide screen a chosen spread of it; on the phone, whose frame is narrow, every
    // place on its grid that stands whole in view, nearest first, so the district still reads as one
    const grid = [];
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) if (i || j) grid.push([-3.4 * i, -3.2 * j]);
    const others = narrow ? grid : [[-3.4, -3.2], [-6.8, -6.4], [-3.4, -9.6], [0, -6.4], [-6.8, 0], [-10.2, -3.2], [-10.2, -9.6], [0, -12.8], [-13.6, 0]];
    const tints = ['#ffc6c0', '#d4d0ff', '#b5e4b7', '#fbde9c', '#c3d6ff', '#ffc4cf', '#ade1e5', '#f7e890', '#febba9'];
    const slugs = ['nectar', 'chest', 'coaster', 'lamp', 'gasket', 'easel', 'gauge', 'spool', 'orbit'];
    // the district fills in from the nearest desk outward
    // only desks that stand whole inside the frame (the phone shows fewer)
    const inside = (at) => [[-1.1, -0.6], [1.1, -0.6], [1.1, 0.6], [-1.1, 0.6]].every(([x, z]) => { const p = cam.proj([at[0] + x, 0.78, at[1] + z]); return p[0] > 10 && p[0] < W - 10 && p[1] < H - 16; });
    const order = others.map((at, i) => [at, i % tints.length]).filter(([at]) => inside(at)).sort((u, v) => Math.hypot(u[0][0] - 2.9, u[0][1] - 3.3) - Math.hypot(v[0][0] - 2.9, v[0][1] - 3.3)).slice(0, 12);
    const drawings = [deskDrawing(cam, [0, 0], { tint: '#a9e5ed' }), ...order.map(([at, i]) => deskDrawing(cam, at, { guides: false, tint: tints[i] }))];
    // the construction under everything: the horizon in pencil, its two vanishing points marked, a few rays from each
    const con = document.createElementNS(NS, 'g');
    con.setAttribute('class', 'line-construction');
    scene.before(con);
    const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); con.append(e); return e; };
    mk('line', { x1: 0, y1: hy, x2: W, y2: hy, class: 'line-pencil' });
    const vps = [cam.vpL, cam.vpR].filter((v) => v[0] > 8 && v[0] < W - 8);
    const rays = [];
    for (const v of [cam.vpL, cam.vpR]){
      for (const k of [0.18, 0.42, 0.7, 1.05]){
        // rays fall from the vanishing point to the bottom edge, fanned across the floor
        const tx = v === cam.vpL ? v[0] + (W * 1.3 - v[0]) * k : v[0] - (v[0] + W * 0.3) * k;
        rays.push(mk('line', { x1: v[0], y1: hy, x2: v[0], y2: hy, class: 'line-pencil is-faint', 'data-x': tx }));
      }
    }
    for (const v of vps){
      mk('circle', { cx: v[0], cy: hy, r: 5, class: 'line-vp' });
      mk('line', { x1: v[0] - 9, y1: hy, x2: v[0] + 9, y2: hy, class: 'line-vp' });
      mk('line', { x1: v[0], y1: hy - 9, x2: v[0], y2: hy + 9, class: 'line-vp' });
    }
    const [main, ...backs] = renderScene(scene, drawings, [{ slug: 'happytohelp', pencil: true }, ...order.map(([, i]) => ({ slug: slugs[i], pencil: true, pencilAlpha: 0.38 }))]);
    set = (s) => {
      // from the first frame: the horizon, its vanishing points and their rays, which reach the edge as the request begins
      rays.forEach((r, k) => {
        const f = Math.min(Math.max(0.6 + (s - 0.004 * (k % 4)) / 0.05, 0), 1);
        const v = k < 4 ? cam.vpL : cam.vpR, tx = +r.getAttribute('data-x');
        r.setAttribute('x2', v[0] + (tx - v[0]) * f); r.setAttribute('y2', hy + (H - hy) * f);
      });
      // the desk's footprint and its district's are in pencil from the first frame; as the request is typed the rest
      // of each box is laid over them
      main.sketch(0.45 + 0.55 * Math.min(Math.max(s / 0.15, 0), 1));
      backs.forEach((b, i) => b.sketch(0.45 + 0.55 * Math.min(Math.max((s - 0.04 - i * 0.008) / 0.12, 0), 1)));
      // 0-.14 the sentence is written on its rule; .1-.2 the rule runs out to the edges
      const n = Math.round(ASK.length * Math.min(Math.max(s / 0.12, 0), 1));
      tx.textContent = ASK.slice(0, n);
      const ruleEnd = x0 + n * perChar;
      const out = Math.min(Math.max((s - 0.1) / 0.1, 0), 1);
      rule.setAttribute('x1', x0 - x0 * out);
      rule.setAttribute('x2', ruleEnd + (W - ruleEnd) * out);
      main.set(Math.min(Math.max((s - 0.18) / 0.62, 0), 1));
      backs.forEach((b, i) => b.set(Math.min(Math.max((s - 0.78 - i * 0.012) / 0.16, 0), 1)));
      const h = main.head() || backs.reduce((a, b) => a || b.head(), null);
      head = () => (s < 0.12 ? [ruleEnd, hy] : s < 0.2 ? [ruleEnd + (W - ruleEnd) * out, hy] : h);
    };
  }

  // the request starts being written while the section is still coming up the screen, so it arrives already moving
  const PRE = 0.55;
  function progress(){
    const r = sec.getBoundingClientRect(), vh = innerHeight;
    return Math.min(Math.max((vh * PRE - r.top) / Math.max(r.height - vh + vh * PRE, 1), 0), 1);
  }
  let last = -1;
  function update(){
    const s = still ? 1 : progress();
    if (Math.abs(s - last) < 1e-4) return;
    last = s;
    set(s);
    const h = head();
    if (h && s < 0.99){
      const r = stage.getBoundingClientRect();
      const a = clearAngle(r.left + h[0], r.top + h[1], words.getBoundingClientRect(), 336 * 0.78);
      pen.style.transform = `translate3d(${h[0].toFixed(1)}px, ${h[1].toFixed(1)}px, 0) rotate(${a + 38}deg)`;
      pen.classList.add('is-on');
    }
    else pen.classList.remove('is-on');
  }
  build();
  update();
  addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
  addEventListener('resize', () => { build(); last = -1; update(); });
}
