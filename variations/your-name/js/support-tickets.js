// The tickets on the support wall (support.js): who wrote, from where, at what time, what they asked and the answer
// the company's support desk sent. Illustrative messages, not customers.
export const TICKETS = [
  ['Marcus', 'mail', '18:04', 'Where is my order?', 'It left today. Tracking is in your inbox.'],
  ['Priya', 'chat', '18:11', 'Can I change my plan?', 'Done. Your new plan starts today.'],
  ['Tom', 'mail', '18:19', 'Refund for the double charge?', 'Refunded in full. Sorry about that.'],
  ['Aoife', 'chat', '18:26', 'Do you ship to Ireland?', 'We do. Your basket shows the cost.'],
  ['Sam', 'mail', '18:32', 'How do I reset my password?', 'A reset link is on its way to you.'],
  ['Lena', 'chat', '18:40', 'Is the blue one back in stock?', 'Back Thursday. One is put aside for you.'],
  ['Jonah', 'call', '18:47', 'Can I move my booking to Friday?', 'Moved to Friday at ten. See you then.'],
  ['Grace', 'mail', '18:53', 'The invoice has the wrong address.', 'Corrected and sent to you again.'],
  ['Ravi', 'chat', '19:02', 'Can I add a second user?', 'Added. They have an invite now.'],
  ['Mia', 'mail', '19:09', 'Is there a student discount?', 'Yes. It is on your account now.'],
  ['Theo', 'call', '19:15', 'My parcel arrived damaged.', 'A new one ships first thing tomorrow.'],
  ['Nora', 'chat', '19:24', 'Can I pause my subscription?', 'Paused until you say otherwise.'],
  ['Ben', 'mail', '19:31', 'Do you sell gift cards?', 'We do. Pick any amount at checkout.'],
  ['Hana', 'chat', '19:38', 'Which size should I order?', 'Your usual fits. Size guide attached.'],
];

export const CHANNEL = { mail: 'Email', chat: 'Chat', call: 'Voicemail' };

// small line icons for each channel, drawn in the card's ink
export const ICON = {
  mail: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="4.5" width="15" height="11" rx="2"/><path d="m3.5 6 6.5 5 6.5-5"/></svg>',
  chat: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4.5h12a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H9l-3.5 3v-3H4A1.5 1.5 0 0 1 2.5 13V6A1.5 1.5 0 0 1 4 4.5Z"/></svg>',
  call: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.2 3.5 8 7.3 6.6 8.6a9 9 0 0 0 4.8 4.8l1.3-1.4 3.8 1.8-.6 2.6c-.2.7-.8 1.1-1.5 1.1A12.5 12.5 0 0 1 2.5 5.6c0-.7.4-1.3 1.1-1.5Z"/></svg>',
};

// each sender's pastel, from the kit's palette
export const FACE = ['#c9bde9', '#bfe3cf', '#f6d3b8', '#bcd8f0', '#f3c6cf', '#e8e0a8'];
