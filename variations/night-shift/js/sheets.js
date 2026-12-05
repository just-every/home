// 7:00: three sheets on your desk. Approve or reject each; an approval sends its ring out through the city
// (desk.js), and the last one clears the desk.
export function setupSheets(root, scene, getTime){
  const sheets = [...root.querySelectorAll('.sheet')];
  const done = root.querySelector('.sheets-done');
  let shown = -1;
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const sheet = b.closest('.sheet');
    if (!sheet || sheet.classList.contains('answered')) return;
    const ok = b.classList.contains('ok');
    sheet.classList.add('answered', ok ? 'ok' : 'no');
    if (ok && scene.desk.canDecide()) scene.desk.decide('approve', getTime());
    const next = sheets.find((s) => !s.classList.contains('answered'));
    if (next) next.querySelector('.ok').focus({ preventScroll: true });
    else done.textContent = 'Your morning is clear.';
  });
  return {
    update(amount){
      const k = amount.toFixed(2);
      if (k === shown) return;
      shown = k;
      root.style.opacity = k;
      root.style.visibility = amount > 0.02 ? 'visible' : 'hidden';
      root.style.transform = `translateX(-50%) translateY(${((1 - amount) * 40).toFixed(1)}px)`;
      // scrolled away and back: a fresh morning
      if (amount === 0 && sheets.every((s) => s.classList.contains('answered'))){
        sheets.forEach((s) => s.classList.remove('answered', 'ok', 'no'));
        done.textContent = '';
      }
    },
  };
}
