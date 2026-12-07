// Key run (keyrun.css): one example command at a time. Pressing Run a command issues a key at the first station, takes
// it along the lane to the account the command reaches and on to Access expires, where it is gone. What the agent
// prints appears beside it with the key masked, and the counts show one key per command and none left live. Each
// press takes the next command, with a key in a new colour. Reduced motion: the key steps between stations.
// Markup: [data-keyrun] holding .keyrun-lane (the kit's .sequence-steps with li[data-at="issue|cloudflare|github|expire"],
// and svg.keyrun-key), [data-keyrun-lines], [data-keyrun-go], [data-keyrun-status] (aria-live) and
// [data-count="run|issued|live"].

const COMMANDS = [
  { grant: 'cloudflare', name: 'Deploying Lamp to your Cloudflare account', work: ['Restore point made', 'Lamp deployed'] },
  { grant: 'github', name: 'Merging Lamp’s update into your GitHub repository', work: ['Update merged into your version'] },
];
// the three keys of the ring in kit/art/keys.svg, in turn: a new key, in a new colour, for every command
const KEYS = [
  { face: '#9ec2a5', light: '#cde2d0', shine: '#ebf6ed' },
  { face: '#b5a6ce', light: '#ddd5eb', shine: '#f2eef9' },
  { face: '#9ab8cf', light: '#cde0ee', shine: '#ebf4fb' },
];
const MASK = '●●●●●●●●●●●●';

export function setupKeyRun(root){
  const lane = root.querySelector('.keyrun-lane');
  const key = root.querySelector('.keyrun-key');
  const steps = Object.fromEntries([...root.querySelectorAll('[data-at]')].map((li) => [li.dataset.at, li]));
  const lines = root.querySelector('[data-keyrun-lines]');
  const go = root.querySelector('[data-keyrun-go]');
  const status = root.querySelector('[data-keyrun-status]');
  const count = Object.fromEntries([...root.querySelectorAll('[data-count]')].map((b) => [b.dataset.count, b]));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let n = 0, running = false, at = 'issue';

  const wait = (ms) => new Promise((r) => setTimeout(r, reduced.matches ? ms * 0.6 : ms));
  const bump = (k, d) => { count[k].textContent = String(Number(count[k].textContent) + d); };

  // put the key over a station's drawing, at the height of the lane
  function place(name, jump){
    at = name;
    const art = steps[name].querySelector('.sequence-art');
    const a = art.getBoundingClientRect(), l = lane.getBoundingClientRect();
    const vertical = getComputedStyle(steps[name]).textAlign === 'left';
    if (jump) key.classList.add('is-jump');
    key.style.setProperty('--x', `${(a.left - l.left + a.width / 2).toFixed(1)}px`);
    key.style.setProperty('--y', `${(a.top - l.top + a.height * (vertical ? 0.5 : 0.62)).toFixed(1)}px`);
    if (jump){ void key.offsetWidth; key.classList.remove('is-jump'); }
  }
  function light(on, off){
    Object.entries(steps).forEach(([k, li]) => { li.classList.toggle('is-on', k === on); li.classList.toggle('is-off', k === off); });
  }
  function print(text, cls){
    const li = document.createElement('li');
    if (cls) li.className = cls;
    li.textContent = text;
    lines.append(li);
    return li;
  }
  function printKey(){
    const li = print('Key for this command: ');
    li.insertAdjacentHTML('beforeend', `<span class="keyrun-mask" aria-hidden="true">${MASK}</span><span class="sr-only">masked</span>`);
  }

  async function run(){
    if (running) return;
    running = true;
    go.setAttribute('aria-disabled', 'true');
    const cmd = COMMANDS[n % COMMANDS.length], k = KEYS[n % KEYS.length];
    const other = cmd.grant === 'cloudflare' ? 'github' : 'cloudflare';
    n++;
    lines.replaceChildren();
    key.style.setProperty('--key-face', k.face);
    key.style.setProperty('--key-light', k.light);
    key.style.setProperty('--key-shine', k.shine);
    key.classList.remove('is-gone', 'is-turned');
    place('issue', true);
    light('issue', other);
    bump('run', 1);
    print(cmd.name);
    status.textContent = `${cmd.name}. A key is issued for this command alone.`;
    await wait(450);
    key.classList.add('is-held');
    bump('issued', 1); bump('live', 1);
    printKey();
    await wait(900);
    place(cmd.grant);
    light(null, other);
    await wait(820);
    light(cmd.grant, other);
    key.classList.add('is-turned');
    for (const w of cmd.work){ await wait(560); print(w); }
    await wait(700);
    key.classList.remove('is-turned');
    place('expire');
    light(null, other);
    await wait(820);
    light('expire', other);
    key.classList.add('is-gone');
    bump('live', -1);
    print('Command finished. Key expired.', 'is-end');
    status.textContent = 'Command finished. Its key expired, and the agent saw it only as dots.';
    await wait(700);
    key.classList.remove('is-held');
    go.textContent = 'Run another command';
    go.removeAttribute('aria-disabled');
    running = false;
  }

  go.addEventListener('click', run);
  place('issue', true);
  new ResizeObserver(() => place(at, true)).observe(lane);
}
