// The source that runs up the "owns every line" panel (own.js): a few real-looking functions from six of the tools,
// and a small highlighter that colours them the way an editor would (keywords, strings, calls, types, numbers).
export const FILES = [
  ['happytohelp', 'Support', 'src/replies.ts', [
    'export async function answer(ticket: Ticket) {',
    '  const thread = await threads.open(ticket.id);',
    '  const cause = await findCause(thread);',
    '  if (cause.fix) await propose(cause.fix);',
    '  return draftReply(thread, { tone: house.tone });',
    '}',
  ]],
  ['nectar', 'Billing', 'src/invoices.ts', [
    'export function nextInvoice(plan: Plan, account: Account) {',
    '  const lines = plan.items.map((i) => priceLine(i, account));',
    '  const total = lines.reduce((a, l) => a + l.amount, 0);',
    '  return { account: account.id, lines, total, due: plan.due };',
    '}',
  ]],
  ['pantry', 'Books', 'src/close.ts', [
    'export async function closeMonth(month: Month) {',
    '  await reconcile(month.accounts);',
    '  const missing = month.bills.filter((b) => !b.receipt);',
    '  if (missing.length) return ask("Close with bills open?", missing);',
    '  return lock(month);',
    '}',
  ]],
  ['lodge', 'Hiring', 'src/postings.ts', [
    'export function draftPosting(brief: HiringBrief) {',
    '  const stages = ["Apply", "Screen", "Interview", "Offer"];',
    '  return { title: brief.role, pay: brief.range, stages };',
    '}',
  ]],
  ['oncall', 'Status', 'src/rota.ts', [
    'export function buildRota(rules: Coverage, people: Person[]) {',
    '  const week = days(7).map((d) => assign(d, rules, people));',
    '  const gaps = week.filter((d) => !d.backup);',
    '  return gaps.length ? ask("Who covers?", gaps) : week;',
    '}',
  ]],
  ['larder', 'Orders', 'src/restock.ts', [
    'export function restock(stock: Stock, orders: Order[]) {',
    '  const short = need(orders).filter((n) => stock.of(n.item) < n.qty);',
    '  return short.length ? purchaseOrder(short) : null;',
    '}',
  ]],
];

const KEYWORDS = new Set(['export', 'async', 'function', 'const', 'await', 'if', 'return', 'null']);
const TOKEN = /("[^"]*")|(\b\d+\b)|(\b[A-Za-z_]\w*\b)(\s*\()?|(=>|[{}()[\];,.:?<>!=+])/g;

// one line of code as a fragment of coloured spans (textContent only: the code is ours, but no markup is ever parsed)
export function highlight(line){
  const frag = document.createDocumentFragment();
  let at = 0;
  const put = (text, cls) => {
    if (!text) return;
    if (!cls){ frag.append(text); return; }
    const s = document.createElement('span');
    s.className = cls;
    s.textContent = text;
    frag.append(s);
  };
  for (const m of line.matchAll(TOKEN)){
    put(line.slice(at, m.index));
    const [, str, num, word, call, punct] = m;
    if (str) put(str, 'tk-s');
    else if (num) put(num, 'tk-n');
    else if (word){
      put(word, KEYWORDS.has(word) ? 'tk-k' : call ? 'tk-f' : /^[A-Z]/.test(word) ? 'tk-t' : '');
      put(call);
    } else put(punct, 'tk-p');
    at = m.index + m[0].length;
  }
  put(line.slice(at));
  return frag;
}
