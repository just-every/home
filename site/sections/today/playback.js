import { firstMinute, dayMinutes, formatTime, prepareTimeline } from './timeline.js';

const loopMs = 40_000;
const frameMs = 34;
const stepMs = 1000;

function initWorkday(root) {
  const map = root.querySelector('.workday-map');
  const toggle = root.querySelector('[data-workday-toggle]');
  const toggleLabel = toggle.querySelector('[data-workday-toggle-label]');
  const detail = {
    panel: root.querySelector('[data-workday-detail-panel]'),
    note: root.querySelector('.workday-note-text'),
    mark: root.querySelector('[data-workday-detail-mark]'),
    tool: root.querySelector('[data-workday-detail-tool]'),
    title: root.querySelector('[data-workday-detail-title]'),
    copy: root.querySelector('[data-workday-detail-copy]'),
    time: root.querySelector('[data-workday-detail-time]'),
    status: root.querySelector('[data-workday-detail-status]'),
  };
  const cards = [...root.querySelectorAll('.workday-card')]
    .map(button => ({
      button,
      minute: Number(button.dataset.workdayMinute),
      mark: button.querySelector('img').src,
      travel: null,
    }))
    .sort((a, b) => a.minute - b.minute);
  const paintTime = prepareTimeline(map, cards);
  const mobile = matchMedia('(max-width: 680px)');
  const phonePlot = matchMedia('(max-width: 900px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const still = new URLSearchParams(location.search).get('still') === '1';

  let selected = -1;
  let preview = false;
  let minute = 14 * 60 + 20;
  let playing = !reduced.matches && !still;
  let inView = false;
  let hoveredCard = null;
  let timer = null;
  let lastSample = null;

  function showSelection(index, upcoming = false) {
    if (index === selected && upcoming === preview) return;

    const card = cards[index];
    const {
      workdayTool: tool, workdayTitle: title, workdayDetail: copy, workdayStatus: status,
    } = card.button.dataset;
    if (index !== selected) {
      selected = index;
      for (const [cardIndex, { button }] of cards.entries()) {
        const current = cardIndex === selected;
        button.setAttribute('aria-pressed', String(current));
        if (current) button.dataset.workdaySelected = 'true';
        else delete button.dataset.workdaySelected;
      }

      detail.mark.src = card.mark;
      detail.tool.textContent = tool;
      detail.title.textContent = title;
      detail.copy.textContent = copy;
      detail.time.textContent = formatTime(card.minute);
      if (detail.time.matches('time')) detail.time.dateTime = detail.time.textContent;
    }

    preview = upcoming;
    detail.status.dataset.workdayStatus = preview ? 'upcoming' : status;
    if (preview) detail.status.textContent = 'Coming up';
    else detail.status.textContent = status === 'owner' ? 'Needs your approval' : 'Completed';
  }

  function followWork() {
    const latest = cards.findLastIndex(card => card.minute <= minute);
    showSelection(Math.max(0, latest), latest === -1);
  }

  function canPlay() {
    return playing && inView && !document.hidden && !hoveredCard;
  }

  function renderTime() {
    const route = phonePlot.matches ? 'phone' : 'wide';
    paintTime(minute, reduced.matches, inView ? route : null);
  }

  function advance(elapsed) {
    const dayPosition = minute - firstMinute + elapsed * dayMinutes / loopMs;
    minute = firstMinute + dayPosition % (dayMinutes + 1);
    renderTime();
    followWork();
  }

  function sample() {
    timer = null;
    if (canPlay()) {
      const nowMs = performance.now();
      advance(reduced.matches ? stepMs : nowMs - lastSample);
      lastSample = nowMs;
    }
    schedule();
  }

  function schedule() {
    if (!canPlay()) {
      clearTimeout(timer);
      timer = null;
      lastSample = null;
    } else if (timer === null) {
      lastSample ??= performance.now();
      timer = setTimeout(sample, reduced.matches ? stepMs : frameMs);
    }
  }

  function setPlaying(next) {
    playing = next;
    root.dataset.workdayPlaying = String(playing);
    toggleLabel.textContent = playing ? 'Pause' : 'Play';
    toggle.setAttribute('aria-label', `${toggleLabel.textContent} the example day`);
    detail.note.setAttribute('aria-live', playing ? 'off' : 'polite');
    schedule();
  }

  function inspect(index) {
    setPlaying(false);
    minute = cards[index].minute;
    showSelection(index);
    renderTime();
  }

  for (const [index, { button }] of cards.entries()) {
    button.addEventListener('click', () => {
      inspect(index);
      if (!mobile.matches) return;

      const { top, bottom } = detail.panel.getBoundingClientRect();
      if (top < 0 || bottom > window.innerHeight) {
        detail.panel.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    });
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) inspect(index);
    });
    button.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch') return;
      hoveredCard = button;
      schedule();
    });
    button.addEventListener('pointerleave', () => {
      if (hoveredCard !== button) return;
      hoveredCard = null;
      schedule();
    });
  }

  toggle.addEventListener('click', () => setPlaying(!playing));
  root.querySelector('[data-workday-previous]').addEventListener('click', () => {
    inspect((selected + cards.length - 1) % cards.length);
  });
  root.querySelector('[data-workday-next]').addEventListener('click', () => {
    inspect((selected + 1) % cards.length);
  });
  root.querySelector('[data-workday-back]')?.addEventListener('click', () => {
    setPlaying(false);
    const { button } = cards[selected];
    button.focus({ preventScroll: true });
    button.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', () => {
    setPlaying(false);
    if (inView) renderTime();
  });
  phonePlot.addEventListener('change', () => {
    if (inView) renderTime();
  });
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) renderTime();
    schedule();
  }).observe(map);

  setPlaying(playing);
  followWork();
  const focused = cards.findIndex(({ button }) => button === document.activeElement && button.matches(':focus-visible'));
  if (focused === -1) renderTime();
  else inspect(focused);
}

for (const root of document.querySelectorAll('[data-workday]')) {
  let mounted = false;
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) mount();
  });

  function mount() {
    if (mounted) return;
    mounted = true;
    observer.disconnect();
    root.removeEventListener('focusin', mount);
    root.removeEventListener('click', mount, true);
    initWorkday(root);
  }

  observer.observe(root);
  root.addEventListener('focusin', mount);
  root.addEventListener('click', mount, true);
}
