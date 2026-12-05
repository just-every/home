// "Now the books.": eight transactions with no receipts and no categories, and a pile of receipts. Flip the switch and
// each receipt flies to its line, the line takes its category, and closing the month comes to your desk.
const LINES = [
  ['Office supplies', '−42.17', 'Supplies'], ['Train tickets', '−86.40', 'Travel'], ['Design software', '−29.00', 'Software'],
  ['Client lunch', '−64.80', 'Meals'], ['Courier', '−18.50', 'Postage'], ['Printer ink', '−37.99', 'Supplies'],
  ['Hosting', '−12.00', 'Software'], ['Taxi', '−23.10', 'Travel'],
];

export function setupBooks(root){
  const ledger = root.querySelector('.ledger');
  const pile = root.querySelector('.receipts');
  const count = root.querySelector('[data-books-count]');
  const sw = root.querySelector('[data-switch="books"]');
  const close = root.querySelector('.books-close');
  const done = close.querySelector('.desk-done');
  let on = false, timers = [], anims = [];

  function build(){
    ledger.innerHTML = LINES.map(([n, a]) => `<li><span>${n}</span><span class="amt">${a}</span><span class="cat">No receipt</span></li>`).join('');
    pile.innerHTML = LINES.map(([n, a], i) => `<li style="top:${8 + i * 5}px;transform:rotate(${((i * 37) % 13) - 6}deg)">${n}<i>${a.slice(1)}</i></li>`).join('');
    root.querySelector('.books-win').classList.remove('is-filed');
    count.textContent = '0';
  }
  function handOver(){
    on = true;
    sw.setAttribute('aria-pressed', 'true');
    const rows = [...ledger.children], slips = [...pile.children].reverse();
    rows.forEach((row, i) => timers.push(setTimeout(() => {
      const slip = slips[i], a = slip.getBoundingClientRect(), b = row.getBoundingClientRect();
      const dx = b.right - 60 - a.left, dy = b.top + b.height / 2 - (a.top + a.height / 2);
      anims.push(slip.animate([
        { transform: slip.style.transform, opacity: 1 },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 50}px) rotate(160deg) scale(.7)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${dx}px, ${dy}px) rotate(360deg) scale(.15)`, opacity: 0 },
      ], { duration: 480, easing: 'cubic-bezier(.3, .1, .2, 1)', fill: 'forwards' }));
      timers.push(setTimeout(() => {
        row.classList.add('ok');
        row.querySelector('.cat').textContent = LINES[i][2];
        count.textContent = String(i + 1);
      }, 430));
    }, 150 + i * 190)));
    timers.push(setTimeout(() => { root.querySelector('.books-win').classList.add('is-filed'); }, 150 + rows.length * 190 + 300));
    timers.push(setTimeout(() => { close.hidden = false; }, 150 + rows.length * 190 + 500));
  }
  function takeBack(){
    on = false;
    timers.forEach(clearTimeout); timers = [];
    anims.forEach((a) => a.cancel()); anims = [];
    sw.setAttribute('aria-pressed', 'false');
    close.hidden = true; done.textContent = '';
    build();
  }
  sw.addEventListener('click', () => (on ? takeBack() : handOver()));
  close.addEventListener('click', (e) => {
    const b = e.target.closest('[data-close]');
    if (!b) return;
    done.textContent = b.dataset.close === 'yes' ? 'October is closed.' : 'Left open. It will ask again on Monday.';
  });
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !on) sw.classList.add('nudge'); }, { threshold: 0.35 }).observe(root);
  build();
}
