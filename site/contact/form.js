// The contact form, shared by /contact/ and /bring-your-project/.
// Posts to /api/contact (topics: general, maker; honeypot "website"). When the endpoint is not there, or fails,
// it shows the deck's error line and nothing else: no pretend success.
const SUPPORT = 'support@runeditrun.com';

const TOPICS = {
  question: { label: 'A question', api: 'general', placeholder: 'What would you like to know?' },
  access: { label: 'Access to the Business', api: 'general', placeholder: 'What does your company do, and what do you need running?' },
  made: { label: 'Something I made', api: 'maker', placeholder: 'What did you make, and where can we see it?' },
  project: { label: 'Bring your project', api: 'general', placeholder: 'Where is the code, and what does it do?' },
};

function say(status, kind, text, withMail) {
  status.className = `form-status is-${kind}`;
  status.textContent = text;
  if (withMail) {
    const a = document.createElement('a');
    a.href = `mailto:${SUPPORT}`; a.textContent = SUPPORT;
    status.append(' ', a, '.');
  }
}

export function initContactForm(form) {
  if (!form) return;
  const status = form.querySelector('.form-status');
  const message = form.elements.message;
  const counter = form.querySelector('.counter');
  const chosen = () => form.elements.topic?.value || 'question';

  const sync = () => {
    const t = TOPICS[chosen()] || TOPICS.question;
    message.placeholder = t.placeholder;
  };
  const wanted = new URLSearchParams(location.search).get('topic');
  if (wanted && TOPICS[wanted] && form.querySelector(`input[name="topic"][value="${wanted}"]`)) form.querySelector(`input[name="topic"][value="${wanted}"]`).checked = true;
  form.addEventListener('change', (e) => { if (e.target.name === 'topic') sync(); });
  sync();
  const count = () => { if (counter) counter.textContent = `${message.value.length} of 5,000`; };
  message.addEventListener('input', count); count();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const t = TOPICS[chosen()] || TOPICS.question;
    const text = t.api === 'general' && chosen() !== 'question' ? `Topic: ${t.label}\n\n${message.value}` : message.value;
    const body = { topic: t.api, name: form.elements.name.value, email: form.elements.email.value, message: text, website: form.elements.website.value };
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true; status.className = 'form-status'; status.textContent = '';
    try {
      const res = await fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (res.status === 429) { say(status, 'bad', 'Too many messages at once. Try again in a minute.'); return; }
      if (!res.ok) throw new Error(`contact ${res.status}`);
      form.reset(); sync(); count();
      say(status, 'ok', 'Thanks. We reply by email.');
    } catch (err) {
      console.warn(err);
      say(status, 'bad', 'That did not send. Try again, or write to', true);
    } finally {
      button.disabled = false;
    }
  });
}
