// What the visitor will do with the week. It lives in the browser only: it is written with textContent into the
// giant booked event, the small one in the close, and the label of the final button, and goes nowhere else.
import { fitText } from './fit.js';

export function setupPlan(){
  const input = document.getElementById('plan');
  const event = document.querySelector('.wk-event');
  const text = document.getElementById('plan-text');
  const label = document.getElementById('book-label');
  const button = document.getElementById('book-btn');
  const mini = document.getElementById('mini-event');
  const miniText = document.getElementById('mini-text');
  let value = '';

  function render(){
    const has = value.length > 0;
    event.classList.toggle('has-text', has);
    text.textContent = has ? value + '\u2060' : '';
    if (has) fitText(event, 10, 900, event.parentElement.clientHeight - 14); else event.style.fontSize = '';
    mini.classList.toggle('on', has);
    miniText.textContent = value;
    if (has) fitText(mini, 10, 120);
    label.textContent = value;
    button.classList.toggle('has-plan', has);
    button.setAttribute('aria-label', has ? `Join the waitlist: ${value}` : 'Join the waitlist');
  }
  input.addEventListener('input', () => { value = input.value.replace(/\s+/g, ' ').trimStart(); render(); });
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault(); input.blur();
    document.getElementById('join').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  // typing anywhere while the week is empty goes into it
  let live = false;
  addEventListener('keydown', (e) => {
    if (!live || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
    const t = e.target;
    if (t instanceof HTMLElement && t.closest('input, textarea, select, button, [contenteditable]')) return;
    input.focus({ preventScroll: true });
  });
  addEventListener('resize', () => { if (value) render(); });
  render();
  return {
    setLive(on){ if (on === live) return; live = on; if (!on && document.activeElement === input) input.blur(); },
    focus(){ input.focus({ preventScroll: true }); },
    get value(){ return value; },
    refit(){ if (value) render(); },
  };
}
