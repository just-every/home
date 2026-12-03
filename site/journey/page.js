const card = document.querySelector('[data-auto-drive]');
const button = card.querySelector('[data-play]');
const player = card.querySelector('[data-embed]');

button.hidden = false;
button.addEventListener('click', () => {
  const url = new URL(player.dataset.embed);
  url.searchParams.set('origin', location.origin);

  const iframe = document.createElement('iframe');
  iframe.src = url.toString();
  iframe.title = 'Auto Drive Explained';
  iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  iframe.allowFullscreen = true;

  player.append(iframe);
  player.hidden = false;
  button.remove();
  iframe.focus();
});
