// A tool's film: the poster until the visitor presses Play. Nothing loads before that, it never plays by itself,
// never loops, and it pauses when it scrolls out of view. Once playing, the browser's own controls take over.
// <figure data-film><div class="media-frame"><video preload="none" poster="…" data-src="…mp4"></video>
//   <button type="button" data-film-play>Play the film</button></div></figure>

function setup(box) {
  const video = box.querySelector('video');
  const play = box.querySelector('[data-film-play]');
  play.addEventListener('click', () => {
    if (!video.src) video.src = video.dataset.src;
    video.controls = true;
    play.hidden = true;
    video.play().catch(() => { video.controls = false; play.hidden = false; });
  });
  video.addEventListener('ended', () => { video.controls = false; play.hidden = false; play.textContent = 'Play again'; });
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting && !video.paused) video.pause();
  }).observe(box);
}

document.querySelectorAll('[data-film]').forEach(setup);
