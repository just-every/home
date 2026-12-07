// Connect (connect.css): step 4 of "Using it with your own agent" as a sheet you can sign. Tick what this computer may
// do and press Approve: the sheet is signed with what you ticked, and the steps beside it light up in turn from 5 to 7.
// "Show it again" puts the sheet back. The sheet is an example: nothing here connects a computer.
// Markup: [data-connect] holding checkboxes [data-may], [data-approve], .qsheet-signed, [data-again] and
// [data-connect-status] (aria-live), inside a section whose ol.steps it lights.

const STEP_MS = 1300;

export function setupConnect(root){
  const steps = [...root.closest('section').querySelectorAll('.steps > .step')];
  const sheet = root.querySelector('.qsheet');
  const boxes = [...root.querySelectorAll('[data-may]')];
  const approve = root.querySelector('[data-approve]');
  const again = root.querySelector('[data-again]');
  const signed = root.querySelector('.qsheet-signed');
  const status = root.querySelector('[data-connect-status]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let timers = [];

  const light = (n) => steps.forEach((s, i) => s.classList.toggle('is-current', i === n - 1));
  light(4);
  sheet.tabIndex = -1;

  approve.addEventListener('click', () => {
    const may = boxes.filter((b) => b.checked).map((b) => b.value);
    if (!may.length){ status.textContent = 'Tick at least one thing this computer may do, then press Approve.'; return; }
    sheet.classList.add('is-signed');
    boxes.forEach((b) => { b.disabled = true; });
    approve.disabled = true;
    sheet.focus({ preventScroll: true });   // the pressed button is spent; the signed sheet holds the place
    signed.textContent = `Approved by you: ${may.join(', ')}`;
    status.textContent = `Approved: ${may.join(', ')}. Your agent reads the handover and the harness rules, then starts work.`;
    const run = [5, 6, 7];
    run.forEach((n, i) => timers.push(setTimeout(() => {
      light(n);
      if (n === 7){
        again.hidden = false;
        if (document.activeElement === sheet) again.focus({ preventScroll: true });
      }
    }, reduced.matches ? 0 : (i + 1) * STEP_MS - STEP_MS * 0.6)));
  });

  again.addEventListener('click', () => {
    timers.forEach(clearTimeout); timers = [];
    sheet.classList.remove('is-signed');
    boxes.forEach((b) => { b.disabled = false; });
    approve.disabled = false;
    signed.textContent = '';
    again.hidden = true;
    light(4);
    approve.focus();
    status.textContent = 'The sheet is back at step 4.';
  });
}
