// The sections under the hero, each from its own module, and the Review strip's replay buttons (?review=1 only).
import { setupReceipt } from './receipt/receipt.js';
import { setupLocks } from './locks/locks.js';
import { setupPlug } from './plug/plug.js';
import { setupLast } from './last/last.js';

const receipt = document.querySelector('[data-rent]');
const locks = document.querySelector('[data-locks]');
const plug = document.querySelector('[data-plug]');
const last = document.querySelector('[data-close]');

setupReceipt(receipt);
const wall = setupLocks(locks);
const cord = setupPlug(plug);
const close = setupLast(last);

const review = {
  // the hero's wave: the same as pressing Take it back (again), seen from the top of the page
  wave(){
    scrollTo({ top: 0, behavior: 'auto' });
    document.querySelector('[data-take-back]').click();
  },
  locks(){ wall.relock(); locks.scrollIntoView({ block: 'start' }); },
  plug(){ cord.reset(); plug.scrollIntoView({ block: 'center' }); },
  close(){ last.scrollIntoView({ block: 'center' }); close.play(); },
};
// the header's paper bar: bare over the hall, solid once the sections pass under it
const bar = document.querySelector('.nav');
const hall = document.querySelector('.track');
const solid = () => bar.classList.toggle('is-solid', hall.getBoundingClientRect().bottom <= bar.offsetHeight + 1);
addEventListener('scroll', solid, { passive: true });
addEventListener('resize', solid);
solid();

// the strip is a reviewer's aid: visitors never see it, ?review=1 shows it
if (new URLSearchParams(location.search).get('review') === '1') document.querySelector('.review').hidden = false;
document.querySelectorAll('[data-review]').forEach((b) => b.addEventListener('click', () => review[b.dataset.review]()));
