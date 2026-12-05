// What each piece of the pile is made of: list cards with a small drawn glyph for the kind of job, sticky notes,
// receipts with a torn edge, envelopes, renewal notices and browser slivers. Markup only; hero.css draws them.
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const S = (d) => `<svg class="ic" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><g fill="none" stroke="#243c60" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${d}</g></svg>`;
const GLYPH = {
  mail: S('<rect x="2.5" y="4.5" width="15" height="11" rx="1.5" fill="#fffdf4"/><path d="M3 5.5 L10 11 L17 5.5"/>'),
  receipt: S('<path d="M5 2.5 H15 V17.5 L13.3 16.2 L11.7 17.5 L10 16.2 L8.3 17.5 L6.7 16.2 L5 17.5 Z" fill="#fffdf4"/><path d="M7.5 6.5 H12.5 M7.5 9.5 H12.5 M7.5 12.5 H10.5"/>'),
  cal: S('<rect x="2.5" y="4" width="15" height="13" rx="1.5" fill="#fffdf4"/><path d="M2.5 8 H17.5 M6.5 2.5 V5.5 M13.5 2.5 V5.5"/><path d="M6 11.5 H7 M9.5 11.5 H10.5 M13 11.5 H14 M6 14 H7 M9.5 14 H10.5" stroke-width="1.8"/>'),
  person: S('<circle cx="10" cy="7" r="3.2" fill="#fffdf4"/><path d="M3.8 17 Q4.5 11.5 10 11.5 Q15.5 11.5 16.2 17 Z" fill="#fffdf4"/>'),
  box: S('<path d="M10 2.8 L17 6.3 V13.8 L10 17.3 L3 13.8 V6.3 Z" fill="#fffdf4"/><path d="M3 6.3 L10 9.8 L17 6.3 M10 9.8 V17.3"/>'),
  doc: S('<path d="M5 2.5 H12 L15.5 6 V17.5 H5 Z" fill="#fffdf4"/><path d="M12 2.5 V6 H15.5 M7.5 9.5 H13 M7.5 12 H13 M7.5 14.5 H11"/>'),
  card: S('<rect x="2" y="5" width="16" height="11" rx="1.6" fill="#fffdf4"/><path d="M2 8.3 H18" stroke-width="2.4"/><path d="M5 13 H9"/>'),
  bell: S('<path d="M5 14 V9 Q5 4.5 10 4.5 Q15 4.5 15 9 V14 L16.5 15.5 H3.5 Z" fill="#fffdf4"/><path d="M8.3 17 Q10 18.6 11.7 17 M10 2.6 V4.5"/>'),
};
const PICK = [
  [/receipt|expense|invoice|refund|pay|charge/i, 'receipt'],
  [/saturday|rota|roster|booking|leave|training|covering/i, 'cal'],
  [/interview|candidate|password|accountant/i, 'person'],
  [/stock|supplier|order/i, 'box'],
  [/card|reconcile/i, 'card'],
  [/reply|email|customer|landlord|unread|answer/i, 'mail'],
];
const glyphFor = (text) => { for (const [re, g] of PICK) if (re.test(text)) return GLYPH[g]; return GLYPH.doc; };

// a list card: checkbox, the job, two ruled lines, its glyph; some dog-eared, some taped down
export function cardHTML(text, r){
  const ear = r() < 0.34 ? '<s class="ear"></s>' : '';
  const tape = r() < 0.2 ? `<em class="tape" style="--tr:${((r() - 0.5) * 24).toFixed(0)}deg"></em>` : '';
  return `<b>${esc(text)}</b><i></i><i></i>${glyphFor(text)}${ear}${tape}`;
}
export const stickyHTML = (text) => `<b>${esc(text)}</b><s class="curl"></s>`;
export const receiptHTML = () => '<i></i><i></i><i></i><i class="w"></i><i></i><i class="t"></i>';
export const envelopeHTML = () => '<s class="flap"></s><i class="stamp"></i><i class="ad"></i><i class="ad"></i>';
export const noticeHTML = (text) => `${GLYPH.bell}<span>${esc(text)}</span>`;
