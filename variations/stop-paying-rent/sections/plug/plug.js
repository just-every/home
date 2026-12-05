// "Pull the plug. Watch nothing go dark.": the work your tools do runs in eight lanes beside a wall socket marked
// Subscription with the plug in it (plug-pull.js). Pull the plug out: the room dims for a moment, a shadow starts across
// the lanes as if the power had gone, stops, and falls back, and the work runs on, brighter.
import { TOOLS } from '../tools-data.js';
import { mountPlug } from './plug-pull.js';
import { runLanes } from './plug-lanes.js';

const LANES = ['orbit', 'happytohelp', 'mango', 'coaster', 'spool', 'cradle', 'pencil', 'nectar'];
const JOBS = {
  orbit: ['Follow-up sent', 'Deal moved', 'Quote drafted'], happytohelp: ['Ticket answered', 'Refund replied', 'Bug found'],
  mango: ['Newsletter queued', 'List cleaned', 'Draft ready'], coaster: ['Receipt matched', 'Claim filed', 'Expense checked'],
  spool: ['Error grouped', 'Fix opened', 'Alert closed'], cradle: ['Record updated', 'Form synced', 'Rows merged'],
  pencil: ['Form answered', 'Survey sent', 'Reply sorted'], nectar: ['Invoice sent', 'Card retried', 'Plan changed'],
};

export function setupPlug(root){
  const board = root.querySelector('[data-plug-board]');
  const still = document.documentElement.classList.contains('is-still');

  board.innerHTML = LANES.map((slug, i) => {
    const t = TOOLS.find((x) => x.slug === slug);
    return `<div class="pl-lane" data-slug="${slug}" style="--pastel:${t.pastel};--i:${i}"><span class="pl-tile"><img src="/marks/${slug}.svg" alt="" width="40" height="40" loading="lazy"></span><span class="pl-name">${t.name}</span><span class="pl-track"></span><i class="pl-lamp"></i></div>`;
  }).join('') + '<div class="pl-shade"></div>';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  runLanes(board, (slug) => JOBS[slug], { rate: () => (root.classList.contains('is-pulled') ? 1.8 : 1), still: still || reduced });

  // the scare and the answer: a shadow starts across the lanes, stops, and goes back; the work runs on
  function onPull(){
    root.classList.add('is-pulled');
    root.classList.remove('is-tested'); void root.offsetWidth; root.classList.add('is-tested');
  }
  if (still) root.classList.add('is-pulled', 'is-done');
  const plug = mountPlug({ wall: root.querySelector('.plug-wall'), art: root.querySelector('[data-plug-art]'), grab: root.querySelector('[data-plug-pull]'), onPull, still });
  return {
    async reset(){ root.classList.remove('is-pulled', 'is-tested'); (await plug).reset(); },
    plug,
  };
}
