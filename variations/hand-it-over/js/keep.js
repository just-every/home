// "Still nervous?": the decisions, the code and the keys. Press one and it is handed back to you.
// Each card's drawing (art/keep/<name>.svg) is drawn into the page so its parts can move. The drawings arrive with the
// section, each doing its small thing (css/keep.css), and a press does it again.
export function setupKeep(root){
  const cards = root.querySelectorAll('[data-keep]');
  const play = (b) => { b.classList.remove('play'); void b.offsetWidth; b.classList.add('play'); };
  cards.forEach((b) => {
    fetch(new URL(`../art/keep/${b.dataset.keep}.svg`, import.meta.url)).then((r) => r.text()).then((svg) => {
      // the three drawings each name their ground shadow "shadow"; in one page an id must be unique
      b.querySelector('.keep-art').innerHTML = svg.replace(' id="shadow"', ` id="${b.dataset.keep}-shadow"`);
    });
    b.addEventListener('click', () => {
      play(b);
      // pressing again replays it
      b.setAttribute('aria-pressed', 'false');
      void b.offsetWidth;
      requestAnimationFrame(() => b.setAttribute('aria-pressed', 'true'));
    });
  });
  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return;
    root.classList.add('in');
    cards.forEach(play);
    io.disconnect();
  }, { threshold: 0.3 }).observe(root.querySelector('.keep-row'));
}
