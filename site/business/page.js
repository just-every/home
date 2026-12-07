// The Business: the plan columns in "Three ways to run each tool" light up together, and the moving-in example runs.
import { setupMoveIn } from './parts/movein.js';

document.querySelectorAll('[data-movein]').forEach(setupMoveIn);

const table = document.querySelector("[data-plan-choices]");

if (table) {
  const cells = [...table.querySelectorAll("[data-plan]")];
  let hoveredPlan = null;
  let focusedPlan = null;

  const updateHighlight = () => {
    const activePlan = focusedPlan ?? hoveredPlan;
    cells.forEach((cell) => {
      cell.toggleAttribute("data-highlighted", activePlan !== null && cell.dataset.plan === activePlan);
    });
  };

  table.addEventListener("pointerover", (event) => {
    const cell = event.target instanceof Element ? event.target.closest("[data-plan]") : null;
    if (!cell || !table.contains(cell)) return;
    hoveredPlan = cell.dataset.plan;
    updateHighlight();
  });

  table.addEventListener("pointerleave", () => {
    hoveredPlan = null;
    updateHighlight();
  });

  table.addEventListener("focusin", (event) => {
    const cell = event.target instanceof Element ? event.target.closest("[data-plan]") : null;
    if (!cell || !table.contains(cell)) return;
    focusedPlan = cell.dataset.plan;
    updateHighlight();
  });

  table.addEventListener("focusout", (event) => {
    if (table.contains(event.relatedTarget)) return;
    focusedPlan = null;
    updateHighlight();
  });
}
