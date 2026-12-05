const table = document.getElementById('q-table');
const finder = table.closest('.q-browser');
const empty = finder.querySelector('.filter-empty');
const count = finder.querySelector('[data-q-count]');
const search = finder.querySelector('[data-q-search]');
const input = search.querySelector('input');
const chips = [...finder.querySelectorAll('.filters [data-group]')];
const topics = [...table.tBodies].map((body) => ({
  body,
  group: body.dataset.group,
  count: body.querySelector('.topic-n'),
  questions: [...body.querySelectorAll('tr[id^="q-"]')].map((row) => ({
    row,
    text: row.textContent.toLowerCase(),
  })),
}));
const total = topics.reduce((sum, topic) => sum + topic.questions.length, 0);

let group = 'all';

function render() {
  const terms = input.value.toLowerCase().split(/\s+/).filter(Boolean);
  const matchesByGroup = new Map([['all', 0]]);
  let shown = 0;

  for (const topic of topics) {
    let matches = 0;
    for (const question of topic.questions) {
      const matched = terms.every((term) => question.text.includes(term));
      question.row.hidden = !matched;
      if (matched) matches++;
    }

    matchesByGroup.set(topic.group, matches);
    matchesByGroup.set('all', matchesByGroup.get('all') + matches);
    topic.body.hidden = matches === 0 || (group !== 'all' && group !== topic.group);
    if (!topic.body.hidden) shown += matches;
    topic.count.textContent = `${matches} ${matches === 1 ? 'question' : 'questions'}`;
  }

  for (const chip of chips) {
    chip.setAttribute('aria-pressed', String(chip.dataset.group === group));
    chip.querySelector('.count').textContent = matchesByGroup.get(chip.dataset.group);
  }
  table.hidden = shown === 0;
  empty.hidden = shown > 0;
  count.textContent = shown === total ? `All ${total} questions.` : `Showing ${shown} of ${total} questions.`;
}

function hashTarget() {
  try {
    return document.getElementById(decodeURIComponent(location.hash.slice(1)));
  } catch {
    return null;
  }
}

function writeAddress() {
  const url = new URL(location.href);
  const query = input.value.trim();

  if (group === 'all') url.searchParams.delete('topic');
  else url.searchParams.set('topic', group);
  if (query) url.searchParams.set('q', query);
  else url.searchParams.delete('q');
  if (hashTarget()?.closest('[hidden]')) url.hash = '';
  if (url.href !== location.href) history.replaceState(history.state, '', url);
}

function clearFilters() {
  group = 'all';
  input.value = '';
}

function revealHash() {
  const target = hashTarget();
  if (!target?.closest('[hidden]')) return;

  clearFilters();
  render();
  writeAddress();
  target.scrollIntoView();
}

function readAddress() {
  const params = new URLSearchParams(location.search);
  const requestedGroup = params.get('topic');

  group = chips.some((chip) => chip.dataset.group === requestedGroup) ? requestedGroup : 'all';
  input.value = (params.get('q') || '').slice(0, input.maxLength);
  render();
  revealHash();
}

function applyFilters() {
  render();
  writeAddress();
  if (finder.getBoundingClientRect().top < 0) finder.scrollIntoView();
}

for (const chip of chips) {
  chip.setAttribute('role', 'button');
  chip.setAttribute('aria-controls', table.id);
  chip.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    group = group === chip.dataset.group ? 'all' : chip.dataset.group;
    applyFilters();
  });
  chip.addEventListener('keydown', (event) => {
    if (event.key !== ' ') return;
    event.preventDefault();
    chip.click();
  });
}

input.addEventListener('input', applyFilters);
search.addEventListener('submit', (event) => event.preventDefault());
empty.querySelector('[data-q-reset]').addEventListener('click', (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  clearFilters();
  applyFilters();
  input.focus();
});

search.hidden = false;
count.hidden = false;
readAddress();
window.addEventListener('hashchange', revealHash);
window.addEventListener('popstate', readAddress);
