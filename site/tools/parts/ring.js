// The directory's head ring (markup from build/directory.mjs ringHtml): one tab stop for the whole ring, arrow keys
// walk the marks in order (outer ring, then the inner), pointing at or focusing a mark names it in the middle, and
// choosing one hands its slug to onPick (the directory finds its card). Returns the marks by slug.
export function wireRing(root, onPick) {
  const face = root.querySelector('.ring-face');
  const read = root.querySelector('.ring-read');
  const [name, fn, state] = read.children;
  const marks = [...root.querySelectorAll('.ring-mark')];

  let current = marks[0];
  const rove = (to) => { current.tabIndex = -1; current = to; current.tabIndex = 0; };
  marks.forEach((m) => { m.tabIndex = m === current ? 0 : -1; });

  const show = (m) => {
    name.textContent = m.querySelector('.ring-name').textContent;
    fn.textContent = m.dataset.fn;
    state.textContent = m.closest('.is-soon') ? 'Coming soon' : 'Out now';
    read.hidden = false;
    face.classList.add('is-reading');
  };
  const clear = () => {
    if (face.contains(document.activeElement) && document.activeElement.matches(':focus-visible')) return show(document.activeElement);
    read.hidden = true;
    face.classList.remove('is-reading');
  };

  marks.forEach((m, i) => {
    m.addEventListener('pointerenter', () => show(m));
    m.addEventListener('pointerleave', clear);
    m.addEventListener('focus', () => { rove(m); show(m); });
    m.addEventListener('blur', () => setTimeout(clear));
    m.addEventListener('click', (e) => { e.preventDefault(); onPick(m.dataset.tool); });
    m.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      const to = step ? marks[(i + step + marks.length) % marks.length]
        : e.key === 'Home' ? marks[0] : e.key === 'End' ? marks[marks.length - 1] : null;
      if (!to) return;
      e.preventDefault();
      to.focus();
    });
  });
  return new Map(marks.map((m) => [m.dataset.tool, m]));
}
