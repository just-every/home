// The phone Menu is a <details>: a tap on Menu opens and closes it. It also closes on a tap anywhere else, on Escape,
// and once a destination is chosen, so it never sits open over the page.
export function wireMenu(menu) {
  const close = () => { menu.open = false; };
  document.addEventListener('pointerdown', (e) => { if (menu.open && !menu.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { close(); menu.querySelector('summary').focus(); } });
  menu.querySelectorAll('nav a').forEach((a) => a.addEventListener('click', close));
}
