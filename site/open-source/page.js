// Run one yourself: the picked tool fills both commands, the repository link and its tile.
const select = document.getElementById('run-tool');
const card = document.getElementById('run-card');
const tile = document.getElementById('run-tile');
const code = document.getElementById('run-cmd');
const installed = document.getElementById('run-installed-cmd');
const repo = document.getElementById('run-repo');

function syncTool() {
  const option = select.selectedOptions[0];
  const project = `just-every/run-${select.value}`;
  code.textContent = `npx -y @runeditrun/rer dev ${project}`;
  installed.textContent = `rer dev ${project}`;
  repo.href = `https://github.com/${project}`;
  repo.textContent = `github.com/${project}`;
  card.style.setProperty('--tool', option.dataset.accent);
  card.style.setProperty('--tool-pastel', option.dataset.pastel);
  tile.style.setProperty('--tool-pastel', option.dataset.pastel);
  tile.href = `../${select.value}/`;
  tile.querySelector('img').src = `../marks/${select.value}.svg`;
  tile.querySelector('b').textContent = option.textContent;
  tile.querySelector('b + span').textContent = option.dataset.fn;
}

select.addEventListener('change', syncTool);
syncTool();
