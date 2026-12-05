const section = document.querySelector('.numeral-statement');

if (section) {
  const tabs = [...section.querySelectorAll('[role="tablist"] [role="tab"]')];
  const panels = tabs.map((tab) => section.querySelector(`#${tab.getAttribute('aria-controls')}`));
  const stopEntrance = introduceNumeral(panels[0]);

  function selectTab(index) {
    if (index !== 0) stopEntrance?.();
    tabs.forEach((tab, i) => {
      const selected = i === index;
      tab.setAttribute('aria-selected', selected);
      tab.tabIndex = selected ? 0 : -1;
      panels[i].inert = !selected;
    });
    tabs[index].focus({ preventScroll: true });
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(index));
    tab.addEventListener('keydown', (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      let next;
      switch (event.key) {
        case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
        case 'ArrowRight': next = (index + 1) % tabs.length; break;
        case 'Home': next = 0; break;
        case 'End': next = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      selectTab(next);
    });
  });
}

function introduceNumeral(panel) {
  const image = panel.querySelector('img');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const still = new URLSearchParams(location.search).get('still') === '1';
  if (motion.matches || still || !('IntersectionObserver' in window) || !image.animate) return;

  const abortController = new AbortController();
  const { signal } = abortController;
  const visibleFraction = 0.4;
  let inView = false;
  let animation;

  function stop() {
    observer.disconnect();
    abortController.abort();
    animation?.cancel();
  }

  function enter() {
    if (!inView || animation || !image.naturalWidth || document.hidden) return;
    animation = image.animate(
      [{ opacity: 0.6, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
      { duration: 600, easing: 'ease-out' }
    );
    animation.onfinish = stop;
  }

  const observer = new IntersectionObserver((entries) => {
    inView = entries.at(-1).intersectionRatio >= visibleFraction;
    if (animation && !inView) stop();
    else enter();
  }, { threshold: visibleFraction });

  image.addEventListener('load', enter, { signal, once: true });
  image.addEventListener('error', stop, { signal, once: true });
  motion.addEventListener('change', stop, { signal });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && animation) stop();
    else enter();
  }, { signal });
  observer.observe(image.parentElement);
  return stop;
}
