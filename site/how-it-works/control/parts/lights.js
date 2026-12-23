// Lights (lights.css): lays out the hall of lamp-lit desks, then wires the master switch. Pause sends the hall dark from
// the front row back; Resume lights it again the same way. Reduced motion: every lamp changes at once.
// Markup: [data-lights] holding [data-lights-toggle] (with .lights-word), [data-lights-state] (aria-live) and an empty
// .lights-floor. The hall is an example: the switch talks to nothing.

const LAMPS = ['#a9e5ed', '#ffc6c0', '#fbde9c', '#cfccf4', '#bdd8ff', '#ffc4cf', '#c9d6f1', '#febba9', '#f7e890', '#b5e4b7'];
const ROWS = 9;

export function setupLights(root){
  const floor = root.querySelector('.lights-floor');
  const btn = root.querySelector('[data-lights-toggle]');
  const word = btn.querySelector('.lights-word');
  const state = root.querySelector('[data-lights-state]');
  const narrow = matchMedia('(max-width: 760px)');

  function build(){
    const cols = narrow.matches ? 9 : 13, mid = (cols - 1) / 2;
    floor.replaceChildren();
    for (let r = ROWS - 1; r >= 0; r--){            // far rows first: the grid fills from the top
      for (let c = 0; c < cols; c++){
        const desk = document.createElement('span');
        desk.className = 'lights-desk';
        const lamp = document.createElement('span');
        lamp.className = 'lights-lamp';
        lamp.style.setProperty('--lamp', LAMPS[(r * 3 + c * 7) % LAMPS.length]);
        lamp.style.setProperty('--delay', `${(r * 0.09 + Math.abs(c - mid) * 0.03).toFixed(3)}s`);
        desk.append(lamp);
        floor.append(desk);
      }
    }
  }
  build();
  narrow.addEventListener('change', build);

  btn.addEventListener('click', () => {
    const paused = root.classList.toggle('is-paused');
    word.textContent = paused ? 'Resume' : 'Stop';
    state.textContent = paused
      ? 'Stopped. The Business refuses agents’ changes until you resume.'
      : 'Running. Agents carry on, and nothing was lost.';
  });
}
