// "Start with the inbox.": mail keeps arriving and the count keeps climbing until you flip the switch. Then the agent
// answers all of it at once, and the one thing that needs a person (a refund) comes to your desk.
const MAIL = [
  ['Maya', 'Where is my order? It said Tuesday.'], ['Tom', 'Can I change my booking to the 14th?'],
  ['Olivia', 'Refund for the damaged lamp, $240', 'ask'], ['Ben', 'Do you ship to Canada?'],
  ['Priya', 'The password reset email never came.'], ['Leo', 'Our invoice needs the VAT number on it.'],
  ['Ava', 'Can I pause my subscription for a month?'], ['Noah', 'Wrong size. Can I swap it?'],
  ['Zoe', 'Is the blue one back in stock?'], ['Sam', 'Are you open on Sunday?'], ['Ruby', 'Coupon code won’t work.'],
  ['Kai', 'Can someone call me back?'], ['Ivy', 'Love it. Thank you!'], ['Eli', 'How do I add a second user?'],
];
const FACE = ['#a9e5ed', '#f7e08b', '#ffc6bd', '#cfc6f5', '#bfe3a8', '#f5c29d'];

export function setupInbox(root){
  const list = root.querySelector('.inbox-list');
  const count = root.querySelector('[data-inbox-count]');
  const sw = root.querySelector('[data-switch="inbox"]');
  const desk = root.querySelector('.inbox-desk');
  const done = desk.querySelector('.desk-done');
  let n = 0, waiting = 0, timer = 0, visible = false, on = false, timers = [];

  function setCount(v){ waiting = v; count.textContent = String(v); count.parentElement.classList.remove('bump'); void count.offsetWidth; count.parentElement.classList.add('bump'); }
  function add(){
    const [who, text, kind] = MAIL[n % MAIL.length];
    const li = document.createElement('li');
    li.dataset.kind = kind || '';
    li.innerHTML = `<span class="face" style="background:${FACE[n % FACE.length]}">${who[0]}</span><span><span class="who"></span><span class="text"></span></span><span class="chip">Unread</span>`;
    li.querySelector('.who').textContent = who;
    li.querySelector('.text').textContent = text;
    list.prepend(li);
    n++;
    setCount(waiting + 1);
    while (list.children.length > 9) list.lastElementChild.remove();
  }
  // it piles up while you watch
  function tick(){ if (visible && !on) add(); timer = setTimeout(tick, 900 + Math.random() * 700); }

  function handOver(){
    on = true;
    sw.setAttribute('aria-pressed', 'true');
    const items = [...list.children];
    items.forEach((li, i) => timers.push(setTimeout(() => {
      const ask = li.dataset.kind === 'ask';
      li.classList.add(ask ? 'ask' : 'done');
      li.querySelector('.chip').textContent = ask ? 'Needs you' : 'Replied';
      if (!ask) timers.push(setTimeout(() => li.classList.add('gone'), 260));
      setCount(Math.max(waiting - 1, 0));
    }, 120 + i * 110)));
    timers.push(setTimeout(() => {
      list.innerHTML = '';
      const zero = document.createElement('p');
      zero.className = 'inbox-zero'; zero.textContent = 'Inbox zero.';
      list.append(zero);
      list.closest('.inbox-win').classList.add('is-zero');
      setCount(0);
      desk.hidden = false;
    }, 300 + items.length * 110));
  }
  function takeBack(){
    on = false;
    timers.forEach(clearTimeout); timers = [];
    sw.setAttribute('aria-pressed', 'false');
    desk.hidden = true; done.textContent = '';
    list.closest('.inbox-win').classList.remove('is-zero');
    list.innerHTML = ''; waiting = 0; n = 0;
    for (let i = 0; i < 4; i++) add();
  }
  sw.addEventListener('click', () => (on ? takeBack() : handOver()));
  desk.addEventListener('click', (e) => {
    const b = e.target.closest('[data-desk]');
    if (!b) return;
    done.textContent = b.dataset.desk === 'yes' ? 'Refunded. Olivia has been told.' : 'Declined. The agent offers her a swap instead.';
  });
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !on) sw.classList.add('nudge');
  }, { threshold: 0.35 }).observe(root);
  for (let i = 0; i < 4; i++) add();
  tick();
}
