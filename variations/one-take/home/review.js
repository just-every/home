// The Review strip (outside the design): replay buttons for the one-shot moments, and the real join's payoff.
export function setupReview({ fan, rewind, payoff, onJoined }){
  document.querySelector('[data-replay="fan"]').addEventListener('click', fan);
  document.querySelector('[data-replay="rewind"]').addEventListener('click', rewind);
  document.querySelector('[data-replay="payoff"]').addEventListener('click', payoff);
  // the waitlist form hides itself and puts its answer in its place only when the server stored the join
  const form = document.getElementById('home-waitlist');
  if (form) new MutationObserver(() => { if (form.hidden) onJoined(); }).observe(form, { attributes: true, attributeFilter: ['hidden'] });
}
