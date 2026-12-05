// Race one: start typing a reply and the agent finishes it first. Whatever you typed stays (a greeting it carries on
// from; anything else it politely strikes through) and the rest arrives faster than you can read it.
const MAILS = [
  { from: 'Olivia', text: 'My coupon code won’t work at checkout.', body: 'Fixed. Codes typed in lower case were being refused; yours works now. Sorry for the bother.\n\nThe team' },
  { from: 'Sam', text: 'Can I move Thursday’s booking to Friday?', body: 'Done. You’re in on Friday at 10:00, same room. The calendar invite is updated.\n\nThe team' },
  { from: 'Priya', text: 'I can’t find October’s invoice.', body: 'Here it is, attached. It’s also in your billing page under October from now on.\n\nThe team' },
];
const GREET = ['hi', 'hello', 'hey', 'dear', 'morning'];   // keep in step with the pattern in plan()
const CPS = 260;   // the agent's typing speed, characters a second

// what the agent writes after what you typed: finish your greeting, or take over from scratch
function plan(typed, mail){
  const t = typed.trimStart().toLowerCase();
  const word = GREET.find((g) => g.startsWith(t) && t.length > 0 && t.length < g.length);
  if (word) return { binned: false, add: `${word.slice(t.length)} ${mail.from},\n\n${mail.body}` };
  const g = t.match(/^(hi|hello|hey|dear|morning)\b[\s,]*/);
  if (g){
    const rest = t.slice(g[0].length), name = mail.from.toLowerCase();
    if (rest === '') return { binned: false, add: `${/\s$/.test(typed) ? '' : ' '}${mail.from},\n\n${mail.body}` };
    if (name.startsWith(rest)) return { binned: false, add: `${mail.from.slice(rest.length)},\n\n${mail.body}` };
    if (rest.startsWith(name)) return { binned: false, add: `${/[\s,]$/.test(typed) ? '' : ','}\n\n${mail.body}` };
  }
  return { binned: true, add: `\nHi ${mail.from},\n\n${mail.body}` };
}

export function setupReply(card, { onLose }){
  const input = card.querySelector('[data-reply-input]');
  const shown = card.querySelector('[data-reply-shown]');
  const mailText = card.querySelector('[data-mail-text]');
  const mailFrom = card.querySelector('.mail b');
  const title = card.querySelector('h3');
  const tally = card.querySelector('[data-reply-tally]');
  let n = 0, raf = 0, state = 'idle';

  function show(you, binned, agent, caret){
    shown.innerHTML = '';
    const a = document.createElement('span'); a.className = 'you' + (binned ? ' binned' : ''); a.textContent = you;
    const b = document.createElement('span'); b.className = 'agent'; b.textContent = agent;
    shown.append(a, b);
    if (caret){ const c = document.createElement('span'); c.className = 'caret'; shown.append(c); }
  }
  function start(){
    if (state !== 'idle') return;
    state = 'typing';
    const mail = MAILS[n % MAILS.length];
    // give the visitor a heartbeat's head start, then take over
    setTimeout(() => {
      const you = input.value;
      input.readOnly = true;
      card.classList.add('typing');
      const { binned, add } = plan(you, mail);
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(Math.floor(((now - t0) / 1000) * CPS), add.length);
        show(you, binned, add.slice(0, k), k < add.length);
        if (k < add.length){ raf = requestAnimationFrame(step); return; }
        input.value = you + add;
        state = 'lost';
        card.classList.remove('typing');
        card.classList.add('lost');
        // the score, counted from what actually happened
        tally.textContent = `You: ${you.length} ${you.length === 1 ? 'character' : 'characters'}. Agent: the other ${add.trim().length}.`;
        onLose();
      };
      raf = requestAnimationFrame(step);
    }, 260);
  }
  function load(){
    const mail = MAILS[n % MAILS.length];
    mailFrom.textContent = mail.from;
    mailText.textContent = mail.text;
    title.textContent = `Reply to ${mail.from}`;
  }
  input.addEventListener('input', start);
  input.addEventListener('focus', () => { if (state === 'idle') input.placeholder = 'Go on, type.'; });
  load();
  return {
    reset(){
      cancelAnimationFrame(raf);
      n++; state = 'idle';
      card.classList.remove('typing', 'lost');
      input.readOnly = false; input.value = ''; input.placeholder = 'Type a reply…';
      shown.textContent = ''; tally.textContent = '';
      load();
    },
  };
}
