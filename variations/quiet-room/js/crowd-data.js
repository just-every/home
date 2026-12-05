// The words on the pile. Plain jobs a person keeps meaning to do, with no numbers and no names of anyone's product.
export const LIST_ITEMS = [
  'Reply to the customer from Tuesday', 'Chase the missing receipt', 'Sort out Saturday', 'Follow up with the supplier',
  'Interview candidates', 'Check stock levels', 'Pay the suppliers', 'Draw up the rota', 'Send the quote',
  'Update the website', 'Call the accountant back', 'Confirm the booking', 'Process the invoices', 'Review the contracts',
  'Order more stock', 'Fix the checkout bug', 'Book the team training', 'Renew the domain', 'Reconcile the card',
  'Reply to the landlord', 'Send the invoice reminder', 'Chase the late payment', 'Approve the leave', 'Update the roster',
  'Who is covering Saturday?', 'Export the customer list', 'Back up the spreadsheet', 'Reset her password',
  'Refund the double charge', 'Answer the unread emails', 'File the expenses', 'Post the job ad',
];
export const NOTICES = [
  'Renews tomorrow', 'Card expires this month', 'Trial ends Friday', 'Payment failed', 'Subscription renewal',
  'Annual plan renews', 'Final reminder', 'Your plan renews soon', 'Seats are running out', 'Action needed',
];
// short notes stuck on top of everything
export const STICKIES = ['Saturday?', 'Call the accountant', 'Receipts!', 'Chase the payment', 'Renew the domain', 'Rota', 'Ring the supplier', 'Reply today', 'Payroll Friday', 'Book the van'];
// the sticky notes' papers
export const STICKY_PAPER = ['#fbe48a', '#fbc2c4', '#c9ecd2', '#cfe0fb', '#ffd3a8'];
// the starter list on the page, and the three things that are always in the room
export const STARTER = ['Reply to the customer from Tuesday', 'Chase the missing receipt', 'Sort out Saturday', 'Renew the domain', 'Draw up the rota', 'Follow up with the supplier'];

// a seeded generator, so the same screen arrives every time
export function rng(seed){
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// a tool's pastel, mixed toward paper so cards stay light and the headline stays the loudest thing
export function wash(hex, k = 0.62){
  const n = parseInt(hex.slice(1), 16), p = [0xf6, 0xf0, 0xe2];
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v * k + p[i] * (1 - k)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
// a pastel pushed to a ribbon's colour: the same hue, more saturated. Returns [hue, saturation %, lightness %].
export function vividParts(hex){
  const n = parseInt(hex.slice(1), 16);
  let r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0;
  if (d){ h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return [Math.round(h), 82, Math.round(Math.min(Math.max(l * 100 - 12, 52), 66))];
}
export function vivid(hex){ const [h, s, l] = vividParts(hex); return `hsl(${h} ${s}% ${l}%)`; }
