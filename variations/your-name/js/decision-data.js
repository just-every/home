// What "one decision" (decision.js) shows: the work the company's tools finish on their own, which runs past without
// ever reaching the owner, and the one card that does, with what follows each answer. Illustrative work, not customers.
export const HANDLED = [
  ['happytohelp', 'HappyToHelp', 'Answered Marcus about his order'],
  ['nectar', 'Nectar', 'Sent this week’s invoices'],
  ['pantry', 'Pantry', 'Matched yesterday’s payments to the bank'],
  ['oncall', 'Oncall', 'Found cover for Saturday’s shift'],
  ['larder', 'Larder', 'Reordered packing boxes before they ran out'],
  ['lodge', 'Lodge', 'Shortlisted applicants for the support role'],
  ['nectar', 'Nectar', 'Retried a card payment that failed'],
  ['happytohelp', 'HappyToHelp', 'Moved Jonah’s booking to Friday'],
  ['pantry', 'Pantry', 'Filed a supplier’s receipt'],
  ['larder', 'Larder', 'Booked tomorrow’s courier pickup'],
  ['lodge', 'Lodge', 'Set up interviews for Thursday'],
  ['oncall', 'Oncall', 'Swapped Tuesday’s on-call at Sam’s request'],
];

// what follows each answer: [tool mark, tool, what it does], one after another
export const AFTER = {
  yes: [
    ['nectar', 'Nectar', 'Refunded Grace’s order in full'],
    ['happytohelp', 'HappyToHelp', 'Wrote to Grace to say it is done'],
    ['pantry', 'Pantry', 'Recorded the refund in the books'],
  ],
  no: [
    ['happytohelp', 'HappyToHelp', 'Offered Grace a replacement instead'],
    ['nectar', 'Nectar', 'Held the refund'],
    ['happytohelp', 'HappyToHelp', 'Will ask you again only if she says no'],
  ],
};
