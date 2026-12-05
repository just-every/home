// The header's paper scrim: up whenever what lies behind the header is busy, which is everywhere past the hero (the
// vault's tiers and the wall shelves pass under the links on the ride, rows of desks on the run down to your desk and
// at the close), and the footer's links once the page runs onto them. Once the footer comes into view the scene
// scrolls away under the header, so then the paper goes solid.
const BUSY_FROM = 0.03;
export function setupNavScrim(){
  const nav = document.querySelector('.nav');
  const foot = document.querySelector('.site-foot');
  let on = null, solid = null;
  return {
    update(p){
      const footTop = foot ? foot.getBoundingClientRect().top : Infinity;
      const leaving = footTop < innerHeight - 1;
      const want = leaving || p >= BUSY_FROM;
      if (want !== on){ on = want; nav.classList.toggle('scrim', want); }
      if (leaving !== solid){ solid = leaving; nav.classList.toggle('solid', leaving); }
    },
  };
}
