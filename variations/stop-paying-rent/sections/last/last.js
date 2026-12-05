// "Your last receipt.": the waitlist form (the kit's, unchanged) printed on the last receipt you will get, the email
// field its signature line. When the form really succeeds (the kit's answer appears in its place), the rent line is
// struck through in vermilion and the receipt throws up a burst of scraps. The Review strip can play the same moment.
import { initWaitlist } from '/kit/js/waitlist.js';

const COLOURS = ['#e0482b', '#e0482b', '#febba9', '#a9e5ed', '#ffca9c', '#b5e4b7', '#f7e890', '#d8ea99', '#fed07c', '#ffc6c0'];

export function setupLast(root){
  const form = root.querySelector('form.waitlist');
  const card = root.querySelector('[data-last-receipt]');
  initWaitlist(form);

  function play(){
    card.classList.remove('is-paid');
    card.querySelectorAll('.lr-scrap').forEach((s) => s.remove());
    void card.offsetWidth;
    card.classList.add('is-paid');
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 46; i++){
      const s = document.createElement('i');
      s.className = 'lr-scrap';
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 220 + Math.random() * 380;
      s.style.cssText = `--x:${(Math.cos(a) * v).toFixed(0)}px;--y:${(Math.sin(a) * v).toFixed(0)}px;--r:${((Math.random() - 0.5) * 1440).toFixed(0)}deg;` +
        `--c:${COLOURS[i % COLOURS.length]};--w:${(6 + Math.random() * 10).toFixed(1)}px;--delay:${(Math.random() * 120).toFixed(0)}ms;left:${(20 + Math.random() * 60).toFixed(1)}%`;
      frag.append(s);
    }
    card.append(frag);
  }
  // the kit's answer takes the form's place only when the server stored the email: that is the moment
  new MutationObserver(() => { if (root.querySelector('.waitlist-done')) play(); })
    .observe(form.parentElement, { childList: true });
  return { play };
}
