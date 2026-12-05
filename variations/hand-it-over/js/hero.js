// The hero: the unlit world and the lever across its foot. Each notch hands one district over (scene setCount);
// at "everything" the whole hall is alight and the dare becomes "Good."
import { startScene } from '../world/scene.js';
import { NOTCHES, NOTCH_PASTELS, NOTCH_TOOLS } from '../world/lit.js';
import { setupLever } from './lever.js';

// what the lever says as each notch goes: short, and pleased with you
const SAY = (n) => [
  '', `${n[0]}: theirs now.`, `${n[1]} too.`, `${n[2]}. Easy.`, `${n[3]}. Bold.`, `${n[4]}. Keep going.`,
  `${n[5]}. Nearly.`, `${n[6]}. Go on.`, `${n[7]}. One more.`, 'Everything.',
];

export function setupHero(){
  const hero = document.getElementById('hero');
  const good = hero.querySelector('.h-good'), dare = hero.querySelector('.h-dare');
  const scene = startScene({
    canvas: document.getElementById('scene'),
    copy: document.getElementById('hero-copy'),
    nav: document.querySelector('.nav'),
    // no WebGL: the still picture of the hall, and nothing else
    onFail(){ const img = hero.querySelector('.hero-still'); img.src = img.dataset.src; img.hidden = false; document.documentElement.classList.add('no-webgl'); },
  });
  const lever = setupLever(hero.querySelector('.lever'), {
    names: NOTCHES,
    colours: NOTCH_PASTELS,
    tools: NOTCH_TOOLS,
    sayings: SAY(NOTCHES),
    onCount(n){
      scene?.setCount(n);
      const all = n === NOTCHES.length;
      hero.classList.toggle('is-all', all);
      good.setAttribute('aria-hidden', String(!all));
      dare.setAttribute('aria-hidden', String(all));
    },
  });
  // captures: ?lever=N starts with N districts handed over
  const q = new URLSearchParams(location.search).get('lever');
  if (q !== null) lever.set(Math.min(Math.max(parseInt(q, 10) || 0, 0), 9), true);
  return lever;
}
