// The header stays in view to the foot of the page. Over the pinned scenes the stage handles what sits behind it; once the
// stage starts to scroll away, the close and the footer pass under the header, so a solid paper bar rises behind it.
export function setupDock(){
  const dock = document.querySelector('.nav-dock');
  const track = document.querySelector('.track');
  let key = '';
  function update(){
    const exit = scrollY - (track.offsetHeight - innerHeight);
    const a = Math.min(Math.max(exit / (0.22 * innerHeight), 0), 1);
    const k = a.toFixed(3);
    if (k !== key){ key = k; dock.style.opacity = k; }
  }
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();
}
