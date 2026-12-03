// The dock's rented product names, marks and selected screens come from the
// eight catalogue entries in the markup. Only the nearby workspace loads the stills.
const ownershipDetails = {
  orbit: 'Change the way you track deals and keep your version. The MIT licence carries no fee.',
  happytohelp: 'Your support inbox, with email and website chat, runs in your Cloudflare account. The source is yours to change.',
  mango: 'Keep sending newsletters from your own account, even if you end management.',
  coaster: 'Your expense claims live in a database in your Cloudflare account.',
  spool: 'Your error reports and the source maps behind them stay in your Cloudflare account.',
  cradle: 'Your tables, forms and saved views live in your Cloudflare account. Change them as your projects change.',
  pencil: 'Your forms and the answers people give live in your Cloudflare account. The source is yours to change.',
  nectar: 'Your bill runs and invoices live in your Cloudflare account. The source is in your GitHub, ready to change.'
};

export function createPicture(figure) {
  const frame = figure.querySelector('.move-frame');
  const bays = [...figure.querySelectorAll('.move-tool-bay')];
  const mine = figure.querySelector('.move-mine-count');
  const rented = figure.querySelector('.move-rent-count');
  const brand = figure.querySelector('.move-brand-mark');
  const windowTitle = figure.querySelector('.move-screen-name');
  const glass = figure.querySelector('.move-screen-glass');
  const stack = figure.querySelector('.move-window-stack');
  const title = figure.querySelector('.move-result-title');
  const detail = figure.querySelector('.move-result-detail');
  const previous = figure.querySelector('[data-step="-1"]');
  const next = figure.querySelector('[data-step="1"]');
  const takeAll = figure.querySelector('.move-take-all span');
  const status = figure.querySelector('[role="status"]');
  const input = figure.querySelector('[role="slider"]');
  const screens = new Map();
  let current = 2;
  let nearby = false;

  function mountScreens(count) {
    if (!count || !nearby) return;
    const bay = bays[count - 1];
    const {slug, name} = bay.dataset;
    const previousScreens = bays.slice(Math.max(0, count - 3), count - 1);
    stack.replaceChildren(...previousScreens.map(item => screens.get(item.dataset.slug)));
    glass.replaceChildren(screens.get(slug));
    windowTitle.textContent = name;
    brand.src = 'marks/' + slug + '.svg';
    frame.style.setProperty('--tint', bay.style.getPropertyValue('--tint'));
  }

  const proximity = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    nearby = true;
    for (const bay of bays) {
      const {slug, screen} = bay.dataset;
      bay.querySelector('.move-key-mark').loading = 'eager';
      const image = new Image();
      image.alt = '';
      image.decoding = 'async';
      image.src = screen;
      screens.set(slug, image);
    }
    mountScreens(current);
    proximity.disconnect();
  }, {rootMargin: '220px 0px'});
  proximity.observe(frame);

  function show(count) {
    const was = current;
    current = count;
    const remaining = bays.length - count;
    for (const [i, bay] of bays.entries()) {
      const owned = i < count;
      bay.dataset.owned = String(owned);
      const {name, rented: product, function: category} = bay.dataset;
      bay.querySelector('.move-bay-title').textContent = owned ? name : product;
      bay.querySelector('.move-bay-meta').textContent = category[0].toUpperCase() + category.slice(1);
      bay.querySelector('.move-bay-state').textContent = owned ? 'Yours. ' : 'Rented. ';
    }
    mine.textContent = count;
    rented.textContent = remaining;
    previous.disabled = count === 0;
    next.disabled = remaining === 0;
    takeAll.textContent = remaining ? 'Own them all' : 'Start over';
    const active = bays[count - 1];
    mountScreens(count);
    let headline, explanation;
    if (remaining === 0) {
      headline = 'All eight tools are yours.';
      explanation = 'Your source stays in GitHub and your data stays in your Cloudflare account. End management and the tools keep running.';
    } else if (count === 0) {
      headline = 'Every tool is rented.';
      explanation = 'The providers hold the code and your data. Stop paying for a subscription and access to that tool ends.';
    } else if (count < was) {
      headline = 'Back to renting ' + bays[count].dataset.rented + '.';
      explanation = 'The provider runs this tool in its cloud and sets the price. Your access lasts as long as you pay.';
    } else {
      headline = active.dataset.name + ' is yours.';
      explanation = ownershipDetails[active.dataset.slug];
    }
    title.textContent = headline;
    detail.textContent = explanation;
    input.setAttribute('aria-valuenow', count);
    input.setAttribute('aria-valuetext', count + ' yours, ' + remaining + ' rented');
  }

  function announce() {
    status.textContent = current + ' yours, ' + (bays.length - current) + ' rented. ' + title.textContent + ' ' + detail.textContent;
  }

  return {frame, bays, input, show, announce};
}
