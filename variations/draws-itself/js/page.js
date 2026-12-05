// The page under the hero: the set pieces, the waitlist, the header's scrim and the review strip's replay buttons.
import { initWaitlist } from '/kit/js/waitlist.js';
import { setupLine } from './line.js';
import { setupTools } from './tools.js';
import { setupChange } from './change.js';
import { setupClose } from './close.js';
import { setupRail } from './rail.js';
import { setupKeep } from './keep.js';

const q = new URLSearchParams(location.search);
const still = q.get('still') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
// the header stays in view; its paper scrim comes up once the page has scrolled
const root = document.documentElement;
const scrolled = () => root.classList.toggle('is-scrolled', scrollY > 2);
addEventListener('scroll', scrolled, { passive: true });
scrolled();
// the review strip is a reviewer's aid: it shows only with ?review=1
if (q.get('review') === '1') root.classList.add('is-review');

document.fonts.ready.then(() => {
  setupRail({ still });
  setupLine({ still });
  setupTools({ still });
  setupChange({ still });
  setupKeep({ still });
  const close = setupClose({ still });
  initWaitlist(document.getElementById('home-waitlist'));
  // the review pill steps out of the way of the sign-up panel and the footer when they pass under it
  const review = document.querySelector('.review');
  const under = new Set();
  const strip = new IntersectionObserver((es) => {
    for (const e of es) e.isIntersecting ? under.add(e.target) : under.delete(e.target);
    review.classList.toggle('is-tucked', under.size > 0);
  }, { rootMargin: `-${Math.max(innerHeight - 56, 0)}px 0px 0px 0px` });
  strip.observe(document.querySelector('.close-panel'));
  strip.observe(document.querySelector('.site-foot'));
  document.querySelector('[data-replay="hero"]').addEventListener('click', () => window.__scene && window.__scene.replay());
  document.querySelector('[data-replay="join"]').addEventListener('click', () => {
    document.getElementById('join').scrollIntoView({ block: 'center', behavior: 'instant' });
    close.play();
  });
});
