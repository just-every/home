// The pass on the AI Engineer Sydney page. kit/js/waitlist.js runs the form itself; this only helps on a phone:
// - while the email field has focus and the on-screen keyboard is up, it keeps the field and the button in the
//   visible part of the screen (the keyboard shrinks the visual viewport, not the page);
// - a "Join at the front of the queue" link elsewhere on the page puts the cursor in the field as it jumps to the pass.
const pass = document.getElementById('pass');
const form = pass?.querySelector('form.waitlist');
const email = form?.elements.email;
const button = form?.querySelector('button[type="submit"]');

function keepInView() {
  const vv = window.visualViewport;
  if (!vv || document.activeElement !== email || form.hidden) return;
  const top = email.getBoundingClientRect().top - vv.offsetTop;   // within the visible part
  const bottom = button.getBoundingClientRect().bottom - vv.offsetTop;
  const room = vv.height - 12;
  if (bottom <= room && top >= 8) return;
  // bring the button's foot just above the keyboard, without pushing the field off the top
  const by = Math.min(bottom - room, top - 8);
  if (Math.abs(by) > 1) window.scrollBy({ top: by, behavior: 'instant' });
}

if (email && button) {
  let frame = 0;
  const soon = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(keepInView); };
  window.visualViewport?.addEventListener('resize', soon);
  email.addEventListener('focus', () => setTimeout(soon, 350));   // after the browser's own scroll to the field

  document.querySelectorAll('a[data-to-pass]').forEach((link) => {
    link.addEventListener('click', () => {
      // focus inside the tap itself, so a phone opens its keyboard; the link's own jump then brings the pass up
      if (!form.hidden) email.focus({ preventScroll: true });
    });
  });
}
