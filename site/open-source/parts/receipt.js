// "Your last receipt." (markup in open-source/index.html, look in parts/receipt.css). Press Shred it: the monthly bill
// for rented software feeds through the shredder and comes out as strips in the colours of the tools that replace it,
// which stay hanging from it; the empty window above the shredder closes; each rented name on the last receipt is
// struck through as its JustEvery tool is written in, and the rent line is struck. Print it again puts the bill back.
// An example only: it calls nothing. Under reduced motion it jumps to the same end picture the page shows without script.
const root = document.querySelector('[data-shred]');
const controls = root.querySelector('.shred-controls');
const go = root.querySelector('[data-shred-go]');
const again = root.querySelector('[data-shred-again]');
const status = root.querySelector('[data-shred-status]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const timers = [];
const later = (ms, fn) => timers.push(setTimeout(fn, reduced.matches ? 0 : ms));

function ready() {
  timers.splice(0).forEach(clearTimeout);
  root.classList.add('is-resetting', 'bill-out', 'is-due');
  root.classList.remove('is-shredding', 'is-feeding');
  void root.offsetWidth;
  root.classList.remove('is-resetting');
  go.hidden = false;
  again.hidden = true;
}

go.addEventListener('click', () => {
  go.hidden = true;
  again.hidden = false;
  again.focus();
  root.classList.add('is-shredding', 'is-feeding');
  root.classList.remove('bill-out');
  later(1750, () => root.classList.remove('is-feeding'));
  status.textContent = 'Shredding the monthly receipt for rented software.';
  later(1500, () => root.classList.remove('is-due'));
  later(2900, () => {
    root.classList.remove('is-shredding');
    status.textContent = 'Your last receipt: HubSpot, Zendesk, Mailchimp, Expensify, Sentry, Airtable, Typeform and Stripe Billing are struck through, each beside the JustEvery tool that replaces it, marked Yours. The rent is struck through.';
  });
});

again.addEventListener('click', () => {
  ready();
  go.focus();
  status.textContent = 'The monthly receipt is back on the machine.';
});

ready();
controls.hidden = false;
