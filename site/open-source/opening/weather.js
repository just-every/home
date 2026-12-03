import { stormCloud, stormWisps } from './sky-cloud.js';
import { rainArt } from './sky-rain.js';
import { sunArt } from './sky-sun.js';

let weatherInstance = 0;
const between = (value, low, high) => Math.max(low, Math.min(high, value));

function illustration(drawing) {
  return `<svg aria-hidden="true" focusable="false" class="sky-drawing" viewBox="0 0 440 210" width="440" height="210"
    preserveAspectRatio="xMidYMax meet">${drawing}</svg>`;
}

// Only the rain needs ongoing motion. The comparison owns viewport and tab
// visibility, while this observer stops it when the drawing itself has left.
function watchRain(storm) {
  const observer = new IntersectionObserver(([entry]) => {
    storm.dataset.weatherVisible = String(entry.isIntersecting);
  });
  observer.observe(storm);
}

export function mountWeather(root) {
  const storm = root.querySelector('.sky-storm');
  const sun = root.querySelector('.sky-sun');
  if (!storm || !sun) throw new Error('The weather illustration requires both sky hosts.');

  const id = `sky-${++weatherInstance}`;
  storm.innerHTML = illustration(rainArt() + stormWisps() + stormCloud(id));
  sun.innerHTML = illustration(sunArt());
  watchRain(storm);
  const bands = storm.querySelectorAll('[data-rain-band]');
  let lastCount;

  function setCount(count) {
    const step = Number.isFinite(count) ? between(Math.round(count), 0, 12) : 0;
    if (step === lastCount) return;
    lastCount = step;
    const share = step / 12;
    const weather = {
      '--storm-ink': (1 - share ** 1.75).toFixed(3),
      '--storm-width': (1 - share * .73).toFixed(3),
      '--storm-height': (1 - share * .65).toFixed(3),
      '--storm-retreat': `${(-share * 44).toFixed(1)}px`,
      '--storm-lift': `${(-share * 5).toFixed(1)}px`,
      '--rain-lift': `${(-share * 55).toFixed(1)}px`,
      '--rain-depth': (1 - share * .42).toFixed(3),
      '--clearing-ink': (.23 + .69 * share).toFixed(3),
    };
    for (const [property, value] of Object.entries(weather)) storm.style.setProperty(property, value);
    for (const band of bands) {
      const limit = 2 + Number(band.dataset.rainBand) * 2;
      const ink = between((limit - step) / 2, 0, 1);
      band.style.setProperty('--rain-ink', ink);
      band.dataset.dry = String(ink === 0);
    }
    sun.style.setProperty('--solar-disc', (1 + share * .33).toFixed(3));
    sun.style.setProperty('--solar-rays', (1 + share * .125).toFixed(3));
    sun.style.setProperty('--solar-ink', (.79 + share * .21).toFixed(3));
  }

  setCount(0);
  return setCount;
}
