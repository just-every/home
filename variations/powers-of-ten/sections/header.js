// The header stays in view the whole way down (ui.css fixes it to the window). Once the landing copy has gone and
// content passes under it, a paper scrim sits behind it so nothing reads through; decided from the scroll position
// alone, so a jump lands on the right state.
import { onScroll } from './util.js';

const track = document.querySelector('.track');
const root = document.documentElement;
onScroll(() => {
  const run = Math.max(track.offsetHeight - innerHeight, 1);
  root.classList.toggle('nav-solid', scrollY / run > 0.06);
});
