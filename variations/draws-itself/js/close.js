// "Your turn.": the close. A desk waits in light construction lines on the navy panel; typing your email inks it
// in a stroke at a time, and when the waitlist takes you (the form's real success) the pen finishes it: hatching,
// the JustEvery mark stamped on, colour. The review strip replays it.
import { camera, deskDrawing, renderScene } from './persp.js';
import { penSvg } from '../home/pen.js';

const NS = 'http://www.w3.org/2000/svg';
const OPEN = 0.14;   // the opening frame: the construction lines laid, the ink not yet begun

export function setupClose({ still }){
  const host = document.getElementById('close-art');
  const form = document.getElementById('home-waitlist');
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 520 420');
  svg.setAttribute('class', 'close-svg');
  host.append(svg);
  const pen = document.createElement('div');
  pen.className = 'pen stage-pen';
  pen.innerHTML = penSvg('pen-glow-close');
  host.append(pen);
  const cam = camera({ yaw: 0.72, eye: [2.9, 2.4, 3.3], F: 500, cx: 255, cy: 26 });
  // under it, the finished outline as a faint ghost: the desk that is waiting to be inked
  const ghost = document.createElementNS(NS, 'g');
  ghost.setAttribute('class', 'close-ghost');
  svg.append(ghost);
  renderScene(ghost, [deskDrawing(cam, [0, 0], { guides: false, tint: '#f2ecdf' })], [{ ink: '#8ea3cf', hatch: '#5d76ad', shades: ['#163371', '#143069', '#122c62'], screen: '#163371', shadowAlpha: [0, 0], href: '/kit/favicon.svg', tintAlpha: [0, 0] }])[0].set(0.7);
  const [desk] = renderScene(svg, [deskDrawing(cam, [0, 0], { tint: '#f2ecdf' })], [{
    ink: '#eef2fa', guide: '#9db2e0', hatch: '#a9b9da', shades: ['#2b4785', '#233c74', '#1c3266'], screen: '#1c3266', shadow: '#030f2e', shadowAlpha: [0.35, 0.5],
    href: '/kit/favicon.svg', tintAlpha: [1, 0.22],
  }]);
  let p = 0, target = OPEN, raf = 0;
  const pose = () => {
    desk.set(p);
    const h = desk.head(), r = host.getBoundingClientRect(), s = r.width / 520;
    if (h && p < 0.995 && h[0] > 0 && h[0] < 520 && h[1] > 0 && h[1] < 420){ pen.style.transform = `translate3d(${(h[0] * s).toFixed(1)}px, ${(h[1] * s).toFixed(1)}px, 0)`; pen.classList.add('is-on'); }
    else pen.classList.remove('is-on');
  };
  function run(){
    raf = 0;
    p += Math.sign(target - p) * Math.min(Math.abs(target - p), 0.012);
    pose();
    if (Math.abs(target - p) > 1e-4) raf = requestAnimationFrame(run);
  }
  const to = (v) => { target = v; if (still){ p = v; pose(); return; } if (!raf) raf = requestAnimationFrame(run); };

  // typing inks the desk in, up to its outline; it never finishes on its own
  const email = form.elements.email;
  email.addEventListener('input', () => to(Math.min(OPEN + email.value.length * 0.025, 0.66)));
  // the waitlist's own success: the form is hidden and its answer takes its place
  new MutationObserver(() => { if (form.hidden) play(); }).observe(form, { attributes: true, attributeFilter: ['hidden'] });
  function play(){ p = 0; to(1); }

  // the opening frame: construction lines only, drawn when the close comes into view
  new IntersectionObserver(([e]) => { if (e.isIntersecting && p < OPEN) to(Math.max(target, OPEN)); }, { threshold: 0.3 }).observe(host);
  if (still) to(1); else { desk.set(0); }
  return { play };
}
