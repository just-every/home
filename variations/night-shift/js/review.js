// The reviewer's strip: one quiet pill, bottom left, whose replay button plays the close. Built only when the address
// carries ?review=1 (page.js); otherwise it is not in the page at all.
export function setupReview(playClose){
  const strip = document.createElement('div');
  strip.className = 'review';
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', 'Review');
  strip.tabIndex = 0;
  strip.innerHTML = '<span>Review</span><button type="button">Play the close</button>';
  strip.querySelector('button').addEventListener('click', playClose);
  document.body.append(strip);
}
