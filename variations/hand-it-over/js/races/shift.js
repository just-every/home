// Race three: reach for an open shift and it is filled before you get there (on hover with a mouse, on touch with a
// finger, on focus from the keyboard). Every open shift does it.
const DAYS = ['Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const ROWS = [
  { name: 'Front desk', cells: ['Casey', 'Riley', 'Morgan', null, null] },
  { name: 'Kitchen', cells: ['Taylor', 'Casey', 'Riley', 'Morgan', null] },
  { name: 'Floor', cells: ['Jordan', 'Alex', 'Jamie', null, 'Quinn'] },
  { name: 'Till', cells: ['Sam', null, 'Avery', 'Alex', 'Jamie'] },
];
const WHO = ['Jordan', 'Riley', 'Avery', 'Sam', 'Casey'];
const TINT = { Sam: '#cfe6f8', Taylor: '#e0d6f7', Casey: '#c9ebe0', Riley: '#f7e3a9', Morgan: '#f6d0c6', Alex: '#d4ecc4', Jamie: '#f5d6e6', Quinn: '#d9e2f2', Avery: '#f9dcbf', Jordan: '#e9e4a8' };
const SAY = ['Taken.', 'Covered.', 'Already.', 'Nope.', 'Done.'];

export function setupShift(card, { onLose }){
  const grid = card.querySelector('[data-roster]');
  const body = card.querySelector('.race-body');
  let filled = 0, lost = false, rest = [];

  function build(){
    grid.innerHTML = '<span></span>' + DAYS.map((d) => `<span class="h" role="columnheader">${d}</span>`).join('');
    ROWS.forEach((r) => {
      grid.insertAdjacentHTML('beforeend', `<span class="r" role="rowheader">${r.name}</span>`);
      r.cells.forEach((who, i) => {
        grid.insertAdjacentHTML('beforeend', who
          ? `<span class="c full" role="gridcell" style="background:${TINT[who]}">${who}</span>`
          : `<button type="button" class="c" role="gridcell" aria-label="Open shift, ${r.name}, ${DAYS[i]}"></button>`);
      });
    });
    grid.querySelectorAll('button.c').forEach((b) => {
      const take = (e) => fill(b, e);
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') take(e); });
      b.addEventListener('pointerdown', take);
      b.addEventListener('focus', take);
    });
  }
  function fill(b, e){
    if (b.dataset.took) return;
    if (e.type === 'pointerdown') e.preventDefault();
    const who = WHO[filled % WHO.length];
    b.dataset.took = '1';
    b.classList.add('took');
    b.style.background = TINT[who];
    b.textContent = who;
    b.setAttribute('aria-label', `${who} took it`);
    // the little gloat over the cell
    const r = b.getBoundingClientRect(), c = body.getBoundingClientRect();
    const tag = document.createElement('span');
    tag.className = 'taken'; tag.textContent = SAY[filled % SAY.length];
    tag.style.left = `${r.left - c.left + r.width / 2}px`; tag.style.top = `${r.top - c.top - 18}px`;
    body.append(tag);
    setTimeout(() => tag.remove(), 1200);
    filled++;
    if (!lost){
      lost = true; card.classList.add('lost'); onLose();
      // and then the rest of the week, one open shift after another, before you can reach for the next
      [...grid.querySelectorAll('button.c:not(.took)')].forEach((o, i) => rest.push(setTimeout(() => fill(o, { type: 'auto' }), 650 + i * 220)));
    }
  }
  build();
  return {
    // nobody reached: the first open shift fills on its own, and the rest follow
    demo(){ const o = grid.querySelector('button.c:not(.took)'); if (o && !lost) fill(o, { type: 'auto' }); },
    reset(){ rest.forEach(clearTimeout); rest = []; filled = 0; lost = false; card.classList.remove('lost'); build(); } };
}
