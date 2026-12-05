// "Save {Name}'s place." The kit's waitlist form, unchanged (kit/js/waitlist.js), with the company field filled from
// the typed name until the visitor edits it. When the form really succeeds (the kit replaces it with its answer),
// the company's plate drops in and is stamped; the Review strip can replay that moment.
import { initWaitlist } from '/kit/js/waitlist.js';
import { onName } from './name.js';

export function setupClose(){
  const form = document.getElementById('home-waitlist');
  const company = form.elements.company;
  const plate = document.querySelector('.close-plate');
  initWaitlist(form);

  let edited = false;
  company.addEventListener('input', () => { edited = true; });
  onName((n) => { if (!edited) company.value = n; });

  const play = () => {
    plate.classList.remove('saved');
    void plate.offsetWidth;
    plate.classList.add('saved');
  };
  // the kit hides the form and puts its answer after it only once the server has stored the visitor
  new MutationObserver(() => { if (form.hidden) play(); }).observe(form, { attributes: true, attributeFilter: ['hidden'] });
  return { play };
}
