const descriptions = new Map([
  ['first-day', 'A mouse clicks and three folders open in turn as the agents set up mail, accounts and stock.'],
  ['every-day', 'A dial cycles through the three jobs agents repeat during the week: checking, updating and backing up.'],
  ['your-desk', 'A sheet with a red tab slips under the desk lamp for your review, then goes to an approval or return tray.'],
  ['control', 'A dial represents the planned policy for each action. A separate button pauses all agents.'],
  ['keys', 'Each command gets one short-lived key. A timer counts down and the lock closes when the key expires.'],
  ['leaving', 'A carry case shows source code and company records travelling together when you leave.'],
  ['harness', 'A compass represents the company’s strategy agent. Each tool card represents its product agent, with a clock for each live tool’s manager.'],
]);

const captureStill = new URLSearchParams(location.search).get('still') === '1';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const figures = new Map();
const animated = new Set();
const frameInterval = 1000 / 30 - 1;
let animationFrame = 0;

function syncAnimation() {
  if (animated.size > 0) {
    if (!animationFrame) animationFrame = requestAnimationFrame(animate);
  } else if (animationFrame) {
    cancelAnimationFrame(animationFrame);
    animationFrame = 0;
  }
}

function animate(now) {
  animationFrame = 0;
  if (document.hidden) return;
  for (const figure of animated) {
    const delta = now - (figure.lastFrame ?? now);
    if (figure.lastFrame === undefined) {
      figure.lastFrame = now;
    } else if (delta >= frameInterval) {
      figure.elapsed = (figure.elapsed + delta / 1000) % figure.view.duration;
      figure.lastFrame = now;
      figure.view.draw(figure.elapsed);
    }
  }
  syncAnimation();
}

function syncFigure(figure) {
  const { box, view } = figure;
  const onScreen = figure.visible && !document.hidden;
  const still = captureStill || reducedMotion.matches;
  if (onScreen && !view) load(figure);
  if (onScreen && view) {
    const resized = view.resize(figure.refit);
    figure.refit = false;
    if (still) figure.elapsed = view.still;
    if (resized || figure.dirty || figure.lastStill !== still) {
      if (view.draw(figure.elapsed)) {
        figure.lastStill = still;
        figure.dirty = false;
        box.setAttribute('data-ready', '');
      }
    }
  }

  if (onScreen && view?.duration > 0 && !still) {
    animated.add(figure);
  } else if (animated.delete(figure)) {
    figure.lastFrame = undefined;
  }
  syncAnimation();
}

function intersectsViewport(box) {
  const rect = box.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0 &&
    rect.top < window.innerHeight && rect.left < window.innerWidth;
}

async function load(figure) {
  if (figure.loading || figure.failed) return;
  figure.loading = true;
  try {
    const [{ mountFigure }, { build }] = await Promise.all([
      import('./figure-view.js'),
      import(`./models/${figure.name}.js`),
    ]);
    if (!figure.visible || document.hidden || !intersectsViewport(figure.box)) return;

    figure.view = mountFigure(figure.box, build, {
      preserveDrawingBuffer: captureStill,
      onContextRestored() {
        figure.dirty = true;
        syncFigure(figure);
      },
    });
    figure.elapsed = figure.view.still;
    syncFigure(figure);
  } catch (error) {
    figure.failed = true;
    figure.box.setAttribute('data-error', '');
    console.error(`Could not load figure ${figure.name}`, error);
  } finally {
    figure.loading = false;
  }
}

const visibleObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const figure = figures.get(entry.target);
    const { width, height } = entry.intersectionRect;
    figure.visible = entry.isIntersecting && width > 0 && height > 0;
    syncFigure(figure);
  }
}, { threshold: [0, 0.001] });

const resizeObserver = new ResizeObserver((entries) => {
  for (const entry of entries) syncFigure(figures.get(entry.target));
});

for (const box of document.querySelectorAll('.figure[data-figure]')) {
  const name = box.dataset.figure;
  const description = descriptions.get(name);
  if (!description) continue;

  if (!box.hasAttribute('role')) box.setAttribute('role', 'group');
  if (!box.hasAttribute('aria-label') && !box.hasAttribute('aria-labelledby')) {
    box.setAttribute('aria-label', description);
  }

  const figure = { box, name, visible: intersectsViewport(box) };
  figures.set(box, figure);
  visibleObserver.observe(box);
  resizeObserver.observe(box);
  syncFigure(figure);
}

function syncFigures() {
  for (const figure of figures.values()) syncFigure(figure);
}

document.fonts?.ready.then(() => {
  for (const figure of figures.values()) figure.refit = true;
  syncFigures();
});
document.addEventListener('visibilitychange', syncFigures);
reducedMotion.addEventListener('change', syncFigures);
window.addEventListener('resize', syncFigures);
