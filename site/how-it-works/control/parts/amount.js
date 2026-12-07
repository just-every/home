// Amounts set the level: type an amount and the example's row for it is marked (Alone up to $500, Approval up to
// $10,000, Blocked above), and the output says which level it falls in.
export function setupAmount(example){
  const input = example.querySelector('input');
  const output = example.querySelector('output');
  const levels = example.querySelectorAll('[data-level]');
  const idle = output.textContent;
  const dollars = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 20,
  });

  function update() {
    const amount = input.valueAsNumber;
    const valid = Number.isFinite(amount) && amount >= 0;
    let current;

    if (valid) {
      current = amount <= 500 ? 'alone' : amount <= 10000 ? 'approval' : 'blocked';
    }

    for (const row of levels) {
      const active = row.dataset.level === current;
      row.querySelector('.tag').hidden = !active;
      if (active) row.setAttribute('aria-current', 'true');
      else row.removeAttribute('aria-current');
    }

    if (valid) {
      const name = example.querySelector(`[data-level="${current}"] b`).textContent;
      output.textContent = `${dollars.format(amount)} falls in ${name} in the example.`;
    } else {
      output.textContent = idle;
    }
  }

  input.addEventListener('input', update);
  window.addEventListener('pageshow', update);
  update();
}
