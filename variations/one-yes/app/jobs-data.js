// "Every tile is a job, done": what each tile on the wall asks for on its face, and the finished job on its back
// (what was done, in three steps). One tile does not finish: it is a decision, and it waits for your yes.
// The first six are the ones a phone shows.
export const JOBS = [
  { tool: 'nectar', ask: 'Bill every customer this month', done: 'Every customer invoiced', steps: ['Usage counted', 'Invoices drafted', 'Sent and filed'] },
  { tool: 'pantry', ask: 'Close the books for the month', done: 'Books closed', steps: ['Bank feeds matched', 'Receipts attached', 'Month closed'] },
  { tool: 'pier', ask: "Ship today's orders", done: 'Orders out the door', steps: ['Stock picked', 'Labels printed', 'Tracking sent'] },
  { tool: 'lanyard', ask: "Roster next week's shifts", done: 'Next week rostered', steps: ['Shifts filled', 'Swaps sorted', 'Hours to payroll'] },
  { tool: 'lodge', ask: 'Hire a support lead', wait: 'Your first pick is ready for an offer', steps: ['Role posted', 'Applicants screened', 'Interviews held'] },
  { tool: 'coaster', ask: "Pay back the team's expenses", done: 'Expenses reimbursed', steps: ['Receipts checked', 'Matched to policy', 'Batch sent'] },
  { tool: 'orbit', ask: 'Follow up every open deal', done: 'Every deal followed up', steps: ['Deals ranked', 'Follow-ups sent', 'Next steps logged'] },
  { tool: 'vector', ask: 'Triage the new bugs', done: 'Bugs triaged', steps: ['Duplicates merged', 'Priorities set', 'Owners assigned'] },
  { tool: 'lamp', ask: "Post tonight's maintenance", done: 'Status page updated', steps: ['Window scheduled', 'Subscribers told', 'Notice live'] },
  { tool: 'mango', ask: 'Send the monthly newsletter', done: 'Newsletter sent', steps: ['Draft written', 'Sent to opt-ins only', 'Replies sorted'] },
  { tool: 'locket', ask: 'Draft the new client contract', done: 'Contract ready to sign', steps: ['Template filled', 'Clauses checked', 'Version saved'] },
  { tool: 'nook', ask: "Answer the team's questions", done: 'Every question answered', steps: ['Threads read', 'Answers posted', 'Decisions noted'] },
];
