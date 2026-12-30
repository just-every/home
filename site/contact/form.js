// The contact form, shared by /contact/ and /bring-your-project/.
// Posts to /api/contact (topics: general, maker; honeypot "website"). A message counts as saved only when the
// endpoint says so. The visitor can keep typing while it answers: what was sent is shown back as sent, and anything
// changed since stays in the form, marked as not sent.
const SUPPORT = 'support@justevery.com';
// The visitor's own text. The page checks this itself: a maxlength on the box would silently cut a longer paste.
const MESSAGE_MAX = 5000;
const ANSWER_WAIT = 30_000;

const TOPICS = {
  question: { label: 'A question', api: 'general', placeholder: 'What would you like to know?' },
  made: { label: 'Something I made', api: 'maker', placeholder: 'What did you make, and where can we see it?' },
  // `line` goes above the message. The Worker knows this exact line and does not count it (CONTACT_PROJECT_LINE).
  project: { label: 'Bring your project', api: 'general', placeholder: 'Where is the code, and what does it do?', line: 'Topic: Bring your project\n\n' },
};

// What became of the last message, said beside the box once the form no longer holds that message.
const UNSENT = 'What is in the form now has not been sent.';
const SINCE = {
  sending: 'Sending the message as it was before this change.',
  saved: `We saved your last message. ${UNSENT}`,
  refused: `Your last message did not send. ${UNSENT}`,
  unsure: `We could not confirm that your last message was saved. ${UNSENT}`,
};

function say(place, kind, text, withMail) {
  place.className = `${place.classList[0]} is-${kind}`;
  place.textContent = text;
  if (withMail) {
    const a = document.createElement('a');
    a.href = `mailto:${SUPPORT}`; a.textContent = SUPPORT;
    place.append(' ', a, '.');
  }
}

function make(tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}

function receipt(sent) {
  const text = make('p', sent.message.trim());
  text.className = 'saved-text';
  const all = document.createElement('details');
  all.append(make('summary', 'Read the message we saved'), text);
  return [make('p', `Thanks. We saved your message and will reply to ${sent.email.trim()}.`), make('p', `Topic: ${TOPICS[sent.topic].label}`), all];
}

async function post(sent) {
  const { api, line = '' } = TOPICS[sent.topic];
  const body = { topic: api, name: sent.name, email: sent.email, message: line + sent.message.trim(), website: sent.website };
  try {
    const res = await fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout?.(ANSWER_WAIT) });
    if (res.ok) {
      // Only the endpoint's own receipt counts. Something between us and it can answer 200 with a page of its own.
      if ((await res.json().catch(() => null))?.ok === true) return { kind: 'saved' };
      throw new Error(`contact ${res.status} without a receipt`);
    }
    if (res.status === 429) return { kind: 'refused', why: 'Too many messages at once. Try again in a minute.' };
    // The Worker's own words name the field that is wrong.
    if (res.status < 500) return { kind: 'refused', why: (await res.json().catch(() => null))?.error?.message ?? '' };
    throw new Error(`contact ${res.status}`);
  } catch (err) {
    // No answer, or a fault on our side: it may or may not have been stored, so claim neither.
    console.warn(err);
    return { kind: 'unsure' };
  }
}

export function initContactForm(form) {
  if (!form) return;
  const { message, email } = form.elements;
  const status = form.querySelector('.form-status');
  const saved = form.querySelector('.form-saved');
  const note = form.querySelector('.field-note');
  const counter = form.querySelector('.counter');
  const button = form.querySelector('button[type="submit"]');
  let last = null;      // { kind, entry }: the last message sent, and what became of it
  let tried = false;    // Send was pressed with the box empty

  // Once another message is begun, the receipt on the page must not read as that one's.
  const older = () => {
    const first = saved.firstChild;
    if (first) first.textContent = first.textContent.replace('Thanks. We saved your message', 'We saved your earlier message');
  };

  const entry = () => ({ topic: TOPICS[form.elements.topic?.value] ? form.elements.topic.value : 'question', name: form.elements.name.value, email: email.value, message: message.value, website: form.elements.website.value });
  const changed = () => JSON.stringify(entry()) !== JSON.stringify(last.entry);

  // The counter and the line beside the box always describe what is in the form now. True when it can be sent.
  const review = () => {
    const length = message.value.trim().length;
    const over = length - MESSAGE_MAX;
    message.placeholder = TOPICS[entry().topic].placeholder;
    counter.textContent = `${length.toLocaleString('en')} of ${MESSAGE_MAX.toLocaleString('en')}`;
    if (length) tried = false;
    if (last && length && changed()) older();
    if (over > 0) say(note, 'bad', `${over.toLocaleString('en')} ${over === 1 ? 'character' : 'characters'} over the limit. Shorten it, or email it in full to`, true);
    else if (tried) say(note, 'bad', 'Write a message first.');
    else say(note, 'since', last && length && changed() ? SINCE[last.kind] : '');
    message.setAttribute('aria-invalid', String(over > 0 || tried));
    return length > 0 && over <= 0;
  };
  const edited = () => {
    review();
    // A reason such as "That email address does not look right" may no longer hold.
    if (last?.kind === 'refused') say(status, 'idle', '');
  };

  const wanted = new URLSearchParams(location.search).get('topic');
  if (wanted && TOPICS[wanted] && form.querySelector(`input[name="topic"][value="${wanted}"]`)) form.querySelector(`input[name="topic"][value="${wanted}"]`).checked = true;
  form.addEventListener('input', edited);
  form.addEventListener('change', (e) => { if (e.target.name === 'topic') edited(); });
  review();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (last?.kind === 'sending') return;
    say(status, 'idle', '');
    if (!email.reportValidity()) return;
    tried = !message.value.trim();
    if (!review()) {
      message.focus({ preventScroll: true });
      note.parentElement.scrollIntoView({ block: 'start' });
      return;
    }
    last = { kind: 'sending', entry: entry() };
    button.disabled = true;
    review();
    older();
    say(status, 'idle', 'Sending…');
    status.scrollIntoView({ block: 'nearest' });
    const { kind, why } = await post(last.entry);
    last.kind = kind;
    button.disabled = false;
    const kept = changed();
    if (kind === 'saved') {
      say(status, 'idle', '');
      saved.replaceChildren(...receipt(last.entry));
      if (!kept) form.reset();
    } else if (kind === 'refused') {
      say(status, 'bad', `That did not send. ${why ? `${why} ` : ''}Your message is still here. Try again, or write to`, true);
    } else {
      say(status, 'bad', 'We could not confirm that your message was saved. It is still here. Send it again, or write to', true);
    }
    review();
    // Someone still typing is told beside the box; the page does not move under them.
    if (!kept) (kind === 'saved' ? saved : status).scrollIntoView({ block: 'nearest' });
  });
}
