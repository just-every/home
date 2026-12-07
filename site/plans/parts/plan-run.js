// What runs where (plan-run.css): the switch [data-plan-stop] (aria-pressed) swaps each card's .plan-run between
// paying and "if you stop paying". Each .plan-run carries both texts: data-who / data-where (paying) and
// data-who-off / data-where-off (stopped); data-offline marks the plan whose tool goes offline. The change is announced
// in [data-plan-stop-status] (aria-live). An example: nothing here changes a plan.
export function setupPlanRun(root = document){
  const btn = root.querySelector('[data-plan-stop]');
  const status = root.querySelector('[data-plan-stop-status]');
  const runs = [...root.querySelectorAll('.plan-run')];
  if (!btn) return;
  function show(off){
    btn.setAttribute('aria-pressed', String(off));
    for (const r of runs){
      r.querySelector('.plan-run-who').textContent = off ? r.dataset.whoOff : r.dataset.who;
      r.querySelector('.plan-run-where').textContent = off ? r.dataset.whereOff : r.dataset.where;
      r.classList.toggle('is-changed', off && r.dataset.changed !== undefined);
      r.classList.toggle('is-offline', off && r.dataset.offline !== undefined);
    }
    status.textContent = off
      ? runs.map((r) => `${r.dataset.plan}: ${r.dataset.whoOff} ${r.dataset.whereOff}`).join(' ')
      : 'Paying: every plan as it runs today.';
  }
  btn.addEventListener('click', () => show(btn.getAttribute('aria-pressed') !== 'true'));
  show(false);
  status.textContent = '';
}
