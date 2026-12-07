// Contact head slips: each slip is a link to the form on its topic (?topic=…#write, which form.js reads on load).
// With the script, a press picks that topic in place, as if the visitor had pressed its chip, and takes them to the
// message box. The slip of the topic now chosen is marked, and stays in step when a chip is pressed instead.
export function initSlips(root, form) {
  if (!root || !form) return;
  const slips = [...root.querySelectorAll('.slip[data-topic]')];
  const mark = () => {
    const now = form.elements.topic?.value;
    slips.forEach((a) => a.setAttribute('aria-current', String(a.dataset.topic === now)));
  };
  slips.forEach((a) => a.addEventListener('click', (e) => {
    const radio = form.querySelector(`input[name="topic"][value="${a.dataset.topic}"]`);
    if (!radio) return;
    e.preventDefault();
    radio.checked = true;
    radio.dispatchEvent(new Event('change', { bubbles: true }));
    history.replaceState(null, '', `?topic=${a.dataset.topic}#write`);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById('write').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    form.elements.message.focus({ preventScroll: true });
  }));
  form.addEventListener('change', (e) => { if (e.target.name === 'topic') mark(); });
  form.addEventListener('reset', () => setTimeout(mark));
  mark();
}
