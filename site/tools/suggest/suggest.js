// Suggest a tool: post suggestions to /api/suggest and keep the page prefilled from ?q=.
const $ = (selector) => document.querySelector(selector);
const form = $('#suggest-form');
const product = $('#product');
const status = $('#suggest-status');
const idea = $('#blank-idea');
const ideaPreview = $('#idea-preview');
const askButtons = [...document.querySelectorAll('.ask')];

const markAsked = (name) => {
  const selected = name.trim().toLowerCase();
  askButtons.forEach((button) => {
    button.setAttribute('aria-pressed', String(Boolean(selected) && button.dataset.name.toLowerCase() === selected));
  });
};

const showIdea = () => {
  const value = product.value.trim();
  idea.textContent = value;
  ideaPreview.hidden = !value;
};

function ask(name) {
  product.value = name.slice(0, 120);
  markAsked(product.value);
  showIdea();
  status.textContent = '';
  form.scrollIntoView({
    block: 'center',
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  });
  product.focus({ preventScroll: true });
}

askButtons.forEach((button) => {
  button.addEventListener('click', () => ask(button.dataset.name));
});
product.addEventListener('input', () => {
  markAsked(product.value);
  showIdea();
});

const query = new URLSearchParams(location.search).get('q');
if (query) {
  product.value = query.trim().slice(0, 120);
  markAsked(product.value);
  showIdea();
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const send = form.querySelector('button[type=submit]');
  if (send.disabled) return;
  const body = Object.fromEntries(new FormData(form));
  send.disabled = true;
  status.textContent = '';
  try {
    const response = await fetch('/api/suggest', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (response.status === 429) {
      status.textContent = 'Too many messages at once. Try again in a minute.';
      return;
    }
    if (!response.ok || (await response.json().catch(() => null))?.ok !== true) throw new Error(`suggest ${response.status}`);
    const current = new FormData(form);
    if (Object.entries(body).every(([name, value]) => current.get(name) === value)) {
      form.reset();
      markAsked('');
      showIdea();
    }
    status.textContent = 'Thanks. Your suggestion is in.';
  } catch {
    status.textContent = 'That did not send. Try again in a minute.';
  } finally {
    send.disabled = false;
  }
});
