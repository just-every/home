import {createPicture} from './picture.js';
import {connectLine} from './line-input.js';

const figure = document.querySelector('.move-demo');
const {frame, bays, input, show, announce} = createPicture(figure);
const maximum = bays.length;
const phone = matchMedia('(max-width: 760px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const arrival = 4;
let owned = reducedMotion.matches ? arrival : 2;
let position, centers;
let frameId = 0;
let destination = owned;
let performed = reducedMotion.matches;
let visible = false;

function stopAt(n) {
  if (n === 0 || n === maximum) return n / maximum;
  return (centers[n - 1] + centers[n]) / 2;
}

function paint(x) {
  position = x;
  const count = centers.filter(center => x >= center).length;
  frame.style.setProperty('--line', (100 * x) + '%');
  frame.dataset.proportion = x === 1 ? 'all' : x === 0 ? 'none' : 'mixed';
  if (count !== owned) {
    owned = count;
    show(count);
  }
}

function layout() {
  cancelAnimationFrame(frameId);
  centers = bays.map((_, i) => {
    // On a phone the dock is staggered so a vertical line still crosses one
    // centre at a time while all eight text labels retain room on two shelves.
    const mobileCenter = (i + 1) / (maximum + 1);
    return phone.matches ? mobileCenter : (i + .5) / maximum;
  });
  paint(stopAt(owned));
  destination = owned;
  frameId = 0;
}

function finish() {
  cancelAnimationFrame(frameId);
  frameId = 0;
  paint(stopAt(destination));
}

function go(target, duration = 0, report = true) {
  cancelAnimationFrame(frameId);
  destination = Math.max(0, Math.min(maximum, target));
  const from = position;
  const to = stopAt(destination);
  if (!duration || !visible || reducedMotion.matches || from === to) {
    finish();
    if (report) announce();
    return;
  }
  const start = performance.now();
  function advance(now) {
    const t = Math.min(1, (now - start) / duration);
    paint(from + (to - from) * (1 - (1 - t) ** 2));
    if (t < 1) frameId = requestAnimationFrame(advance);
    else {
      finish();
      if (report) announce();
    }
  }
  frameId = requestAnimationFrame(advance);
}

layout();
show(owned);
phone.addEventListener('change', layout);
connectLine({
  figure, input, maximum,
  count: () => owned,
  jump: target => go(target, Math.abs(target - owned) > 1 ? 350 : 0),
  move: paint,
  interrupt() {
    performed = true;
    cancelAnimationFrame(frameId);
    frameId = 0;
    destination = owned;
  }
});

const observer = new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (!visible && frameId) finish();
  if (entry.intersectionRatio >= .5 && !performed) {
    performed = true;
    go(arrival, 720, false);
  }
}, {threshold: [0, .5]});
observer.observe(frame);
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) {
    if (!performed) { performed = true; go(arrival, 0, false); }
    else if (frameId) finish();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && frameId) finish();
});
