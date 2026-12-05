// Which desk takes a line of your list: plain keyword rules over the job's words, first match wins, and a few
// usual jobs per desk for when your list has none for it. No line is sent anywhere; this runs in the page.
import { TOOLS } from './tools-data.js';

const BY = Object.fromEntries(TOOLS.map((t) => [t.slug, t]));
export const tool = (slug) => BY[slug];

// order matters: the narrower words come first ("Book the team training" is training, not the books)
const RULES = [
  [/receipt|expense|mileage|claim/i, 'coaster'],
  [/training|course|induction/i, 'beam'],
  [/rota|roster|shift|cover(ing)?\b|saturday|sunday|weekend|\bleave\b|holiday/i, 'lanyard'],
  [/landlord|tenan|\brent\b|lease/i, 'terrace'],
  [/export|back ?up|spreadsheet|folder|\bfiles?\b/i, 'chest'],
  [/invoice|payment|overdue|\bbill|refund|charge|subscription|\bchase\b/i, 'nectar'],
  [/reconcil|accountant|\bbooks?\b|\btax|\bvat\b|\bgst\b|payroll|\bcard\b|\bbank/i, 'pantry'],
  [/supplier|stock|order|inventory|deliver|shipment/i, 'pier'],
  [/purchas|\bbuy\b|procure/i, 'purse'],
  [/interview|candidate|\bhir(e|ing)\b|job ad|recruit|applicant/i, 'lodge'],
  [/contract|agreement|\bsign\b|\bnda\b/i, 'locket'],
  [/domain|renew/i, 'buoy'],
  [/website|\bsite\b|checkout|\bbug|\bfix\b|broken|deploy/i, 'vector'],
  [/password|access|onboard|new starter|staff|employee/i, 'willow'],
  [/newsletter|marketing|campaign|mailing/i, 'mango'],
  [/customer|reply|email|inbox|support|complain|ticket|unread|answer/i, 'happytohelp'],
  [/booking|appointment|meeting|calendar|schedule/i, 'dial'],
  [/quote|lead|sales|prospect|client|deal|follow.?up/i, 'orbit'],
  [/budget|forecast|cash ?flow/i, 'easel'],
  [/plumber|repair|equipment|maintenance|fridge|machine|\bvan\b/i, 'gasket'],
  [/wiki|handbook|process|policy|how.?to/i, 'slate'],
  [/donat/i, 'coffer'], [/\bforms?\b|survey/i, 'pencil'], [/status|outage|\bdown\b|uptime/i, 'uptime'],
  [/error|crash/i, 'spool'], [/on.?call|pager/i, 'oncall'], [/feature|feedback/i, 'penny'],
  [/\bchat\b|message/i, 'nook'], [/patient|clinic/i, 'balm'], [/guest|check.?in/i, 'cabin'],
  [/time ?sheet|\bhours\b|billable/i, 'gauge'], [/call.?out|site visit|technician/i, 'glove'],
  [/ingredient|batch/i, 'larder'], [/\bteam\b|people/i, 'willow'],
];
// the desk for one line, or null: nothing in the words names one, so it gets a desk of its own
export function deskFor(text){
  for (const [re, slug] of RULES) if (re.test(text)) return BY[slug];
  return null;
}

// the jobs a desk does when your list has nothing for it
export const USUAL = {
  happytohelp: ['Reply to the customer from Tuesday', 'Answer the unread emails'],
  coaster: ['Chase the missing receipt', 'File the expenses'],
  lanyard: ['Draw up the rota', 'Cover Saturday'],
  nectar: ['Send the invoice reminder', 'Chase the late payment'],
  pantry: ['Reconcile the card', 'Call the accountant back'],
  pier: ['Follow up with the supplier', 'Order more stock'],
  lodge: ['Interview candidates', 'Post the job ad'],
  orbit: ['Send the quote', 'Follow up with the client'],
  buoy: ['Renew the domain', 'Check what renews next'],
  dial: ['Confirm the booking', 'Move the Thursday appointment'],
  locket: ['Review the contracts', 'Send the contract to sign'],
  vector: ['Fix the checkout bug', 'Update the website'],
  willow: ['Reset her password', 'Add the new starter'],
  chest: ['Back up the spreadsheet', 'Export the customer list'],
  terrace: ['Reply to the landlord', 'Log the lease renewal'],
  // desks that only take a seat when a line of yours names them
  beam: ['Book the team training', 'Send the course reminders'],
  purse: ['Raise the purchase order', 'Compare the two quotes'],
  mango: ['Send the newsletter', 'Clean the mailing list'],
  easel: ['Update the forecast', 'Check the budget'],
  gasket: ['Book the boiler service', 'Log the broken fridge'],
  slate: ['Write up the opening steps', 'Update the handbook'],
  coffer: ['Thank this month\'s donors', 'Log the gift aid'],
  pencil: ['Send the customer survey', 'Read the form replies'],
  uptime: ['Check the site is up', 'Log the outage'],
  spool: ['Look into the crash', 'Sort the new errors'],
  oncall: ['Swap the on-call week', 'Hand over the pager'],
  penny: ['Sort the feature requests', 'Reply to the feedback'],
  nook: ['Answer the team chat', 'Pin the weekly notes'],
  balm: ['Confirm tomorrow\'s patients', 'Send the clinic reminders'],
  cabin: ['Send the check-in details', 'Turn over the room'],
  gauge: ['Chase the time sheets', 'Total the billable hours'],
  glove: ['Book the site visit', 'Send the technician'],
  larder: ['Count the ingredients', 'Log the new batch'],
};
// the desks on the floor, in the order they are seated (Billing always among them: the sheet comes from it)
export const FLOOR = ['happytohelp', 'coaster', 'lanyard', 'nectar', 'pier', 'pantry', 'lodge', 'orbit', 'buoy', 'dial', 'locket', 'vector', 'willow', 'chest', 'terrace'];
