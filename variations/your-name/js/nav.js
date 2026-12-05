// The header's bar (home/ui.css): none over the hall while its stage holds (the hall keeps its own scrim), paper
// once the page's sections pass under the header, navy over the navy sections (the credits and the close panel).
const navy = [...document.querySelectorAll('[data-nav-navy]')];
const track = document.querySelector('.track');
const bar = document.querySelector('.nav-bar');

export function setupNav(){
  let raf = 0, state = '';
  function check(){
    raf = 0;
    const h = bar.offsetHeight;
    // the hall's stage is pinned until the track's foot reaches the bottom of the window; after that it scrolls away
    let s = track.getBoundingClientRect().bottom > innerHeight + 1 ? 'hall' : 'paper';
    if (s === 'paper' && navy.some((el) => { const r = el.getBoundingClientRect(); return r.top < h * 0.5 && r.bottom > h * 0.5; })) s = 'navy';
    if (s !== state){ state = s; document.documentElement.dataset.nav = s; }
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(check); };
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  check();
}
