// Run one yourself: the picked tool fills both commands and the repository link.
const select = document.getElementById('run-tool');
const code = document.getElementById('run-cmd');
const installed = document.getElementById('run-installed-cmd');
const repo = document.getElementById('run-repo');

function syncTool() {
  const project = `just-every/run-${select.value}`;
  code.textContent = `npx -y @runeditrun/rer dev ${project}`;
  installed.textContent = `rer dev ${project}`;
  repo.href = `https://github.com/${project}`;
  repo.textContent = `github.com/${project}`;
}

select.addEventListener('change', syncTool);
syncTool();
