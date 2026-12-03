// Flow strips: when a .flow[data-flow] first scrolls into view, its "now" line runs from the start of the day to
// where the markup puts it (--now), items ahead of the line wait dashed, and the item that needs you lands on
// the desk as the line passes it. Runs once; settles at once off screen or under reduced motion.
const DURATION = 2600;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const share = (node, name) => parseFloat(node.style.getPropertyValue(name)) || 0;

function play(flow) {
  const map = flow.querySelector('.flow-map');
  const end = share(map, '--now');
  const items = [...flow.querySelectorAll('.flow-items .flow-item')].map((item) => ({ item, at: share(item, '--at'), later: item.classList.contains('is-later') }));
  const sayLane = flow.querySelector('.flow-lane.has-say');
  const sayAt = sayLane ? share(sayLane, '--say-at') : 0;
  const say = flow.querySelector('.flow-desk .is-say');
  let frame = 0;
  let start = 0;

  function pose(now) {
    map.style.setProperty('--now', now.toFixed(2));
    for (const { item, at, later } of items) item.classList.toggle('is-later', later || at > now);
    say?.classList.toggle('is-arrived', now >= sayAt);
  }
  function settle() {
    cancelAnimationFrame(frame);
    pose(end);
    flow.removeAttribute('data-playing');
  }
  function step(time) {
    start ||= time;
    const t = Math.min(1, (time - start) / DURATION);
    pose(end * (1 - (1 - t) ** 3));
    if (t < 1) frame = requestAnimationFrame(step);
    else settle();
  }

  flow.setAttribute('data-playing', '');
  pose(0);
  frame = requestAnimationFrame(step);
  return settle;
}

export function initFlows(root = document) {
  const flows = root.querySelectorAll('.flow[data-flow]');
  if (!flows.length || reduced.matches) return;
  const running = new Map();
  const watch = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting && !running.has(target)) running.set(target, play(target));
      else if (!isIntersecting && running.has(target)) { running.get(target)(); watch.unobserve(target); }
    }
  }, { threshold: 0.4 });
  flows.forEach((flow) => watch.observe(flow));
}
