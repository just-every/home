const toc = document.querySelector('.security-toc details');
const mobileLayout = matchMedia('(max-width: 1000px)');

if (toc) {
  const syncToc = ({ matches }) => {
    toc.open = !matches;
  };

  syncToc(mobileLayout);
  if (mobileLayout.addEventListener) mobileLayout.addEventListener('change', syncToc);
  else mobileLayout.addListener(syncToc);
}

const links = [...document.querySelectorAll('.security-toc a[href^="#"]')];
const sections = links
  .map((link) => document.getElementById(link.hash.slice(1)))
  .filter(Boolean);

if (sections.length && 'IntersectionObserver' in window) {
  const visible = new Set();
  const updateCurrent = () => {
    const target = sections.find((section) => location.hash === `#${section.id}`);
    const current = visible.has(target) ? target : sections.find((section) => visible.has(section));
    links.forEach((link) => {
      if (current && link.hash.slice(1) === current.id) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    });
    updateCurrent();
  });

  sections.forEach((section) => observer.observe(section));
  window.addEventListener('hashchange', updateCurrent);
}
