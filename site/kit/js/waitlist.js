// The waitlist form (kit/waitlist.css, KIT.md "Waitlist form"). Posts { email, company, code, page, website }
// to /api/waitlist. The answer replaces the form: at the front of the queue when the invite code is recognised,
// on the list otherwise, with the code to correct in place when it was not recognised. A failed request says so
// and leaves the form as it was: nobody is told they joined unless the server stored them.
// ?code=XYZ in the address fills in the invite code (the conference link).
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// the plan request form: what a company wants set up, on which plan and when
const PLAN_REQUEST = 'https://pencil-rerb7bfc8fd0634b259ce860.runeditrun.workers.dev/f/plan-request';

// the page a visitor joined from: the waitlist page reports the site page that sent them there
function fromPage(form) {
  if (form.dataset.from === 'referrer' && document.referrer) {
    try {
      const ref = new URL(document.referrer);
      if (ref.origin === location.origin && ref.pathname !== location.pathname) return ref.pathname;
    } catch { /* not a URL: use this page */ }
  }
  return location.pathname;
}

async function post(body) {
  let res;
  try {
    res = await fetch('/api/waitlist', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    return { error: 'That did not go through, so you are not on the list yet. Check your connection and try again.' };
  }
  const data = await res.json().catch(() => null);
  if (res.ok && data?.ok) return { joined: data };
  if (res.status === 429) return { error: 'Too many people joined from this network in the last minute. Try again in a minute.' };
  if (res.status === 400 && data?.error?.code === 'invalid_request') return { error: data.error.message, field: /code/i.test(data.error.message) ? 'code' : 'email' };
  return { error: 'That did not go through, so you are not on the list yet. Try again in a moment.' };
}

function setError(input, message) {
  const id = input.getAttribute('aria-describedby')?.split(' ').find((ref) => ref.endsWith('-error'));
  // the field's own form, so this works before a new answer is in the page
  const slot = id && input.form?.querySelector(`[id="${id}"]`);
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
  if (slot) slot.textContent = message || '';
}

function emailProblem(value) {
  if (!value.trim()) return 'Enter your work email.';
  if (!EMAIL.test(value.trim())) return 'That email address does not look right.';
  return '';
}

function busy(button, on) {
  button.disabled = on;
  button.setAttribute('aria-busy', on ? 'true' : 'false');
}

// the answer, in the form's place
function answer(form, sent, joined) {
  const dark = form.classList.contains('is-dark');
  const id = `${form.id || 'waitlist'}-done`;
  const old = document.getElementById(id);
  const done = document.createElement('div');
  done.className = `waitlist-done${dark ? ' is-dark' : ''}`;
  done.id = id;
  done.tabIndex = -1;
  done.setAttribute('aria-labelledby', `${id}-title`);

  const title = document.createElement('h3');
  title.className = 'waitlist-title';
  title.id = `${id}-title`;
  const text = document.createElement('p');
  const email = sent.email.trim();

  if (joined.priority) {
    const badge = document.createElement('p');
    badge.className = 'waitlist-front';
    badge.textContent = 'Front of the queue';
    done.append(badge);
    title.textContent = joined.invite === 'accepted' ? 'You’re at the front of the queue.' : 'You’re already at the front of the queue.';
    text.textContent = joined.invite === 'accepted'
      ? `Your invite code is in. We email ${email} as soon as your place comes up.`
      : `Your invite code still stands. We email ${email} as soon as your place comes up.`;
    done.append(title, text);
  } else {
    title.textContent = joined.returning ? 'You’re already on the list.' : 'You’re on the list.';
    text.textContent = joined.invite === 'unknown'
      ? `We did not recognise the code “${sent.code.trim()}”, so you are in the main queue for now. Check the code and try it again.`
      : `We email ${email} as soon as your place comes up. Until then, seven short questions tell us what to set up first.`;
    done.append(title, text);
  }

  // most people have no code: what they can do next is the main button, the code comes after it
  const wrong = joined.invite === 'unknown';
  const code = joined.priority ? null : retry(form, sent, wrong);
  const next = document.createElement('p');
  const link = document.createElement('a');
  link.className = wrong ? 'link' : 'btn btn-say';
  link.href = PLAN_REQUEST;
  link.textContent = 'Tell us which tools to set up first';
  if (wrong) next.append(link, ' (seven short questions).');
  else next.append(link);
  if (code && wrong) done.append(code, next);
  else if (code) done.append(next, code);
  else done.append(next);

  if (old) old.replaceWith(done);
  else { form.hidden = true; form.after(done); }
  done.focus();
}

// add or correct an invite code after joining
function retry(form, sent, wrong) {
  const id = `${form.id || 'waitlist'}-retry`;
  const box = document.createElement('form');
  box.className = 'waitlist-retry';
  box.noValidate = true;
  box.innerHTML = `<label>${wrong ? 'Invite code' : 'Have an invite code? It moves you to the front.'}<input name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="64" aria-describedby="${id}-code-error"></label>
    <button class="btn ${wrong ? 'btn-say' : 'btn-quiet'}" type="submit">Use this code</button>
    <span class="waitlist-error" id="${id}-code-error"></span>
    <p class="waitlist-status" role="alert"></p>`;
  const input = box.elements.code;
  const button = box.querySelector('button');
  const status = box.querySelector('.waitlist-status');
  if (wrong) { input.value = sent.code.trim(); setError(input, 'Not recognised. Check the code and try again.'); }
  input.addEventListener('input', () => setError(input, ''));
  box.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    if (!input.value.trim()) { setError(input, 'Enter the invite code.'); input.focus(); return; }
    status.textContent = '';
    busy(button, true);
    const body = { ...sent, code: input.value };
    const result = await post(body);
    busy(button, false);
    if (result.error) { status.textContent = result.error; return; }
    answer(form, body, result.joined);
  });
  return box;
}

export function initWaitlist(form) {
  const { email, company, code } = form.elements;
  const button = form.querySelector('button[type="submit"]');
  const status = form.querySelector('.waitlist-status');

  const given = new URLSearchParams(location.search).get('code');
  if (given && !code.value) code.value = given.slice(0, 64);

  email.addEventListener('blur', () => { if (email.value) setError(email, emailProblem(email.value)); });
  email.addEventListener('input', () => { if (email.getAttribute('aria-invalid') === 'true') setError(email, emailProblem(email.value)); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    const problem = emailProblem(email.value);
    setError(email, problem);
    if (problem) { email.focus(); return; }
    status.textContent = '';
    busy(button, true);
    const sent = { email: email.value, company: company.value, code: code.value, page: fromPage(form), website: form.elements.website.value };
    const result = await post(sent);
    busy(button, false);
    if (result.error) {
      if (result.field === 'email') { setError(email, result.error); email.focus(); return; }
      status.textContent = result.error;
      return;
    }
    answer(form, sent, result.joined);
  });
}

export function initWaitlists() {
  document.querySelectorAll('form.waitlist').forEach(initWaitlist);
}
