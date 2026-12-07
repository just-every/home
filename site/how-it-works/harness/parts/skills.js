// Skills: the chips and the search filter the skills table; a line says how many match.
export function setupSkills(skills){
  const table = document.getElementById('skills-table');
  const groups = [...table.querySelectorAll('tbody[data-group]')].map((body) => ({
    body,
    rows: [...body.querySelectorAll('[data-skill]')],
  }));
  const chips = [...skills.querySelectorAll('button[data-group]')];
  const input = document.getElementById('skill-q');
  const count = skills.querySelector('.search-status');
  const empty = skills.querySelector('.filter-empty');
  let group = 'all';

  function applyFilter() {
    const query = input.value.trim().toLowerCase();
    let shown = 0;
    for (const { body, rows } of groups) {
      const inGroup = group === 'all' || body.dataset.group === group;
      let groupShown = 0;
      for (const row of rows) {
        const hit = inGroup && row.textContent.toLowerCase().includes(query);
        row.hidden = !hit;
        if (hit) groupShown++;
      }
      body.hidden = groupShown === 0;
      shown += groupShown;
    }

    for (const chip of chips) {
      chip.setAttribute('aria-pressed', String(chip.dataset.group === group));
    }
    count.textContent = group === 'all' && !query ? '' : `${shown} ${shown === 1 ? 'skill matches' : 'skills match'}.`;
    empty.hidden = shown > 0;
  }

  for (const chip of chips) {
    chip.addEventListener('click', () => {
      group = chip.dataset.group;
      applyFilter();
    });
  }
  input.addEventListener('input', applyFilter);
  applyFilter();
}
