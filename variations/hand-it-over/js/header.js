// The header stays in view the whole way down. Once the page has moved, a quiet paper scrim sits behind it; while the
// navy close passes under it, the scrim turns navy and the header's words turn paper.
export function setupHeader(nav, scrim, dark){
  const root = document.documentElement;
  let queued = false;
  function update(){
    queued = false;
    // the band the header occupies (the scrim): navy only while the close fills it top to bottom
    const band = Math.round(nav.getBoundingClientRect().bottom + 12);
    scrim.style.height = `${band}px`;
    const r = dark.getBoundingClientRect();
    root.classList.toggle('nav-under', scrollY > 4);
    root.classList.toggle('nav-dark', r.top < band / 2 && r.bottom > band);
  }
  const queue = () => { if (!queued){ queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  update();
}
