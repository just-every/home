// Question desk (question-desk.css): one sheet on the pad at a time. Pressing an option signs the sheet, files it in the
// tray and brings the next one down the lane; after the last, the desk is clear and can be shown again.
// Markup: [data-qdesk] holding .qsheet articles (each with [data-answer] buttons, .qsheet-who b, .qsheet-mark img,
// .qsheet-signed), .qdesk-clear with [data-again], .qdesk-filed, .qdesk-count and [data-qdesk-status] (aria-live).
// The sheets are an example: nothing here talks to a tool.

const SIGN_MS = 900;    // the signed sheet stays on the pad this long before it is filed
const FILE_MS = 620;    // the flight into the tray (question-desk.css .is-filed)

export function setupQuestionDesk(root){
  const sheets = [...root.querySelectorAll('.qsheet')];
  const stack = root.querySelector('.qdesk-stack');
  const clear = root.querySelector('.qdesk-clear');
  const filed = root.querySelector('.qdesk-filed');
  const count = root.querySelector('.qdesk-count');
  const status = root.querySelector('[data-qdesk-status]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0, busy = false, timers = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, reduced.matches ? 0 : ms));
  const who = (sheet) => sheet.querySelector('.qsheet-who b').textContent;

  // one sheet on the pad; the rest wait out of sight (and out of the flow, question-desk.css)
  const show = (sheet, on) => { sheet.classList.toggle('is-waiting', !on); sheet.inert = !on; };
  sheets.forEach((s, i) => { s.hidden = false; show(s, i === 0); });

  // the stack takes the height of what is on top: eased from the old height to the new one
  function reflow(change){
    const from = stack.offsetHeight;
    stack.style.height = '';
    change();
    const to = stack.offsetHeight;
    if (reduced.matches || from === to) return;
    stack.style.height = `${from}px`;
    void stack.offsetHeight;
    stack.style.height = `${to}px`;
    const done = (e) => { if (e.target !== stack) return; stack.style.height = ''; stack.removeEventListener('transitionend', done); };
    stack.addEventListener('transitionend', done);
  }

  function arrive(sheet){
    sheet.classList.add('is-arriving');
    show(sheet, true);
    void sheet.offsetWidth;
    sheet.classList.remove('is-arriving');
  }

  function answer(btn){
    const sheet = btn.closest('.qsheet');
    if (busy || sheet !== sheets[current]) return;
    busy = true;
    const said = btn.textContent.trim();
    btn.classList.add('is-chosen');
    sheet.classList.add('is-signed');
    sheet.querySelector('.qsheet-signed').textContent = `Answered by you: ${said}`;
    const next = sheets[current + 1];
    status.textContent = `${who(sheet)}: ${said}. ` + (next ? `The next question is from ${who(next)}.` : 'Your desk is clear.');

    later(SIGN_MS, () => {
      sheet.classList.add('is-filed');
      const chip = document.createElement('li');
      const mark = sheet.querySelector('.qsheet-mark img').cloneNode();
      const text = document.createElement('span');
      text.textContent = said;
      chip.append(mark, text);
      chip.title = `${who(sheet)}: ${said}`;
      filed.append(chip);
      count.textContent = String(filed.children.length);
      later(FILE_MS, () => {
        reflow(() => {
          show(sheet, false);
          current++;
          if (next) arrive(next); else clear.hidden = false;
        });
        if (next) next.querySelector('[data-answer]').focus({ preventScroll: true });
        else clear.querySelector('[data-again]').focus({ preventScroll: true });
        busy = false;
      });
    });
  }

  function again(){
    timers.forEach(clearTimeout); timers = [];
    reflow(() => {
      sheets.forEach((s) => {
        s.classList.remove('is-signed', 'is-filed');
        s.querySelectorAll('.is-chosen').forEach((b) => b.classList.remove('is-chosen'));
        s.querySelector('.qsheet-signed').textContent = '';
        show(s, false);
      });
      clear.hidden = true;
      arrive(sheets[0]);
    });
    filed.replaceChildren();
    count.textContent = '0';
    current = 0; busy = false;
    sheets[0].querySelector('[data-answer]').focus({ preventScroll: true });
    status.textContent = `The first question is back, from ${who(sheets[0])}.`;
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.matches('[data-answer]')) answer(b);
    else if (b.matches('[data-again]')) again();
  });
}
