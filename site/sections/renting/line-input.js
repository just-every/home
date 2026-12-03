export function connectLine({figure, input, maximum, count, jump, move, interrupt}) {
  let contact;
  function fraction(event) {
    const rect = input.getBoundingClientRect();
    return Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  }

  function tap(event) {
    const grip = figure.querySelector('.move-rail-grip').getBoundingClientRect();
    const line = figure.querySelector('.move-split-rail').getBoundingClientRect().left;
    const before = count();
    const inside = rect => event.clientX >= rect.left && event.clientX <= rect.right
      && event.clientY >= rect.top && event.clientY <= rect.bottom;
    if (inside(grip)) {
      jump(before + (before === maximum ? -1 : 1));
      return;
    }
    // A dock tap includes the indicated tool, even on the two offset phone rows.
    const tile = [...figure.querySelectorAll('.move-tool-bay')].findIndex(bay => inside(bay.getBoundingClientRect()));
    if (tile !== -1) {
      jump(tile < before ? tile : tile + 1);
      return;
    }
    move(fraction(event));
    jump(before === count() ? before + (event.clientX < line ? -1 : 1) : count());
  }

  input.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    interrupt();
    input.focus({preventScroll: true});
    input.setPointerCapture(event.pointerId);
    contact = {id: event.pointerId, x: event.clientX, dragged: false};
  });
  input.addEventListener('pointermove', event => {
    if (event.pointerId !== contact?.id) return;
    if (!contact.dragged && Math.abs(event.clientX - contact.x) < 3) return;
    contact.dragged = true;
    move(fraction(event));
  });
  input.addEventListener('pointerup', event => {
    if (event.pointerId !== contact?.id) return;
    const {dragged} = contact;
    contact = undefined;
    if (dragged) {
      move(fraction(event));
      jump(count());
    } else {
      tap(event);
    }
  });
  input.addEventListener('lostpointercapture', () => {
    if (!contact) return;
    contact = undefined;
    jump(count());
  });
  input.addEventListener('keydown', event => {
    const keys = {ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1};
    let target;
    if (event.key in keys) target = count() + keys[event.key];
    else if (event.key === 'Home') target = 0;
    else if (event.key === 'End') target = maximum;
    else return;
    event.preventDefault();
    interrupt();
    jump(target);
  });
  for (const button of figure.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => {
      interrupt();
      jump(count() + Number(button.dataset.step));
    });
  }
  figure.querySelector('.move-take-all').addEventListener('click', () => {
    interrupt();
    jump(count() === maximum ? 0 : maximum);
  });
}
