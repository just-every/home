import { tools } from './stacks-data.js';
import { mountWeather } from './weather.js';

const demoOrder = ['slate', 'dial', 'mango'];

function span(className, label) {
  const element = document.createElement('span');
  element.className = className;
  element.textContent = label;
  return element;
}

function makeRows(tool, rentals, replacements) {
  const button = document.createElement('button');
  button.className = 'rent-row';
  button.type = 'button';
  button.setAttribute('aria-label', `${tool.rented}, ${tool.price} per year. Switch to ${tool.name}.`);
  const price = span('rent-price', tool.compact ? '' : tool.price);
  if (tool.compact) {
    price.append(span('rent-price-full', tool.price), span('rent-price-compact', tool.compact));
  }
  button.append(span('rent-name', tool.rented), price);
  const rental = document.createElement('li');
  rental.append(button);
  rentals.append(rental);

  const mark = document.createElement('img');
  mark.alt = '';
  mark.width = mark.height = 24;
  mark.loading = 'lazy';
  mark.decoding = 'async';
  mark.src = tool.mark;
  const owned = document.createElement('div');
  owned.className = 'own-row';
  owned.append(mark, span('own-name', tool.name), span('own-price', '$0'));
  const replacement = document.createElement('li');
  replacement.id = `renting-owned-${tool.slug}`;
  button.setAttribute('aria-controls', replacement.id);
  replacement.style.setProperty('--tool-accent', tool.accent);
  replacement.append(owned);
  replacements.append(replacement);

  return { tool, button, owned };
}

function startRenting(root) {
  const rentals = root.querySelector('[data-rentals]');
  const replacements = root.querySelector('[data-replacements]');
  const switchAll = root.querySelector('[data-switch-all]');
  const reset = root.querySelector('[data-reset]');
  const link = root.querySelector('[data-tool-link]');
  const linkText = link.querySelector('[data-link-text]');
  const count = root.querySelector('[data-count]');
  const announcement = root.querySelector('[data-announcement]');
  const currentMark = root.querySelector('[data-current-mark]');
  const currentName = root.querySelector('[data-current-name]');
  const rows = tools.map(tool => makeRows(tool, rentals, replacements));
  const demoRows = demoOrder.map(slug => rows.find(row => row.tool.slug === slug));
  // A Set keeps the picks in the order they were switched.
  const selected = new Set();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const still = new URLSearchParams(location.search).get('still') === '1';
  let setWeather;
  let sectionVisible = false;
  let stackVisible = false;
  let demoStep = 0;
  let demoTimer;

  announcement.setAttribute('role', 'status');
  announcement.setAttribute('aria-atomic', 'true');
  currentMark.alt = '';
  root.dataset.visible = 'false';

  function render(message) {
    const latest = [...selected].at(-1);
    const total = selected.size;
    for (const row of rows) {
      const on = String(selected.has(row));
      row.button.setAttribute('aria-pressed', on);
      row.owned.dataset.on = on;
      row.owned.dataset.latest = String(row === latest);
    }

    count.textContent = `${total} of ${rows.length} switched`;
    switchAll.setAttribute('aria-disabled', String(total === rows.length));
    reset.setAttribute('aria-disabled', String(total === 0));
    currentMark.hidden = link.inert = !latest;
    if (latest) {
      const { tool } = latest;
      if (currentMark.src !== tool.mark) currentMark.src = tool.mark;
      currentName.textContent = `${tool.rented} → ${tool.name}`;
      link.href = tool.href;
      linkText.textContent = `Switch to ${tool.name}`;
    } else {
      currentMark.removeAttribute('src');
      currentName.textContent = 'Pick a tool you rent.';
      link.removeAttribute('href');
      linkText.textContent = '';
    }
    setWeather?.(total);
    if (message) announcement.textContent = `${message} ${count.textContent}.`;
  }

  function pauseDemo() {
    clearTimeout(demoTimer);
    demoTimer = undefined;
  }

  function endDemo() {
    pauseDemo();
    demoStep = demoRows.length;
  }

  function restDemo() {
    for (const row of demoRows.slice(demoStep)) selected.add(row);
    endDemo();
    render();
  }

  function updateVisibility() {
    const visible = sectionVisible && !document.hidden;
    root.dataset.visible = String(visible);
    if (visible && !setWeather) {
      setWeather = mountWeather(root);
      setWeather(selected.size);
    }
    if (reducedMotion.matches && demoStep < demoRows.length) restDemo();
    if (!visible || !stackVisible) {
      pauseDemo();
    } else if (demoStep < demoRows.length && demoTimer === undefined) {
      demoTimer = setTimeout(() => {
        demoTimer = undefined;
        if (document.hidden || !sectionVisible || !stackVisible) return;
        selected.add(demoRows[demoStep++]);
        render();
        updateVisibility();
      }, demoStep === 0 ? 480 : 680);
    }
  }

  for (const [index, row] of rows.entries()) {
    row.button.addEventListener('click', () => {
      endDemo();
      const { tool } = row;
      if (selected.delete(row)) {
        render(`Returned to ${tool.rented}.`);
      } else {
        selected.add(row);
        render(`Switched from ${tool.rented} to ${tool.name}.`);
      }
    });
    row.button.addEventListener('keydown', event => {
      const last = rows.length - 1;
      const targets = {
        ArrowDown: Math.min(index + 1, last), ArrowUp: Math.max(index - 1, 0),
        Home: 0, End: last,
      };
      if (!Object.hasOwn(targets, event.key)) return;
      event.preventDefault();
      rows[targets[event.key]].button.focus();
    });
  }

  switchAll.addEventListener('click', () => {
    endDemo();
    if (selected.size === rows.length) return;
    for (const row of rows) selected.add(row);
    render('Switched all tools.');
  });
  reset.addEventListener('click', () => {
    endDemo();
    if (!selected.size) return;
    selected.clear();
    render('Reset to the rented stack.');
  });
  for (const input of ['focusin', 'pointerdown']) {
    root.addEventListener(input, event => {
      if (event.target.closest('button, a')) endDemo();
    });
  }

  if (still || reducedMotion.matches) restDemo();
  else render();

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target === root) sectionVisible = entry.isIntersecting;
      // Wait until the tools are visible, including when the heading stacks above them.
      if (entry.target === rentals) stackVisible = entry.intersectionRatio >= 0.25;
    }
    updateVisibility();
  }, { threshold: [0, 0.25] });
  observer.observe(root);
  observer.observe(rentals);
  document.addEventListener('visibilitychange', updateVisibility);
  reducedMotion.addEventListener('change', updateVisibility);
}

const root = document.querySelector('#renting');
if (root) startRenting(root);
