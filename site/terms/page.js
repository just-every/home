const rail = document.querySelector('.legal-contents');
const contents = rail.querySelector('details');
const narrow = matchMedia('(max-width: 900px)');
const fitContents = () => { contents.open = !narrow.matches; };
fitContents();
narrow.addEventListener('change', fitContents);

const links = [...contents.querySelectorAll('a[href^="#"]')];
const sections = links.map(link => document.getElementById(link.hash.slice(1)));

function revealLink(link) {
  if (narrow.matches || !contents.open || rail.matches(':hover, :focus-within')) return;
  const item = link.getBoundingClientRect();
  const list = rail.getBoundingClientRect();
  if (item.top < list.top) rail.scrollTop += item.top - list.top;
  else if (item.bottom > list.bottom) rail.scrollTop += item.bottom - list.bottom;
}

if ('IntersectionObserver' in window) {
  const visible = new Set();
  let active;
  function mark() {
    // A short final clause can share the viewport with the preceding clause
    // even after following its anchor. Honour that link when it is in view.
    const target = document.querySelector('.legal-text section:target');
    const current = visible.has(target) ? target : sections.find(section => visible.has(section));
    const link = links[sections.indexOf(current)];
    if (link === active) return;
    active?.removeAttribute('aria-current');
    active = link;
    if (active) {
      active.setAttribute('aria-current', 'location');
      revealLink(active);
    }
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    mark();
  });
  for (const section of sections) observer.observe(section);
  window.addEventListener('hashchange', mark);
}
