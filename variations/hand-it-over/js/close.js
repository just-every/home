// The close: the kit's waitlist form, unchanged. When the server says you joined (the form gives way to its answer),
// a Yes. is stamped across the close. The review strip replays the stamp.
import { initWaitlist } from '/kit/js/waitlist.js';

export function setupClose(root){
  const form = root.querySelector('form.waitlist');
  const stamp = root.querySelector('.yes-stamp');
  initWaitlist(form);
  function play(){
    stamp.classList.remove('play'); root.classList.remove('shake');
    void stamp.offsetWidth;
    stamp.classList.add('play'); root.classList.add('shake');
  }
  new MutationObserver(() => { if (root.querySelector('.waitlist-done')) play(); }).observe(form.parentElement, { childList: true });
  // the review strip is a reviewer's aid: it is there only with ?review=1, never for visitors
  const strip = document.querySelector('.review');
  if (new URLSearchParams(location.search).get('review') !== '1'){ strip.remove(); return; }
  document.documentElement.classList.add('review-on');
  new IntersectionObserver(([e]) => strip.classList.toggle('away', e.isIntersecting), { threshold: 0.2 }).observe(document.getElementById('hero'));
  document.querySelector('[data-replay="yes"]').addEventListener('click', () => { root.scrollIntoView({ behavior: 'smooth' }); setTimeout(play, 500); });
}
