// What somebody has to know before using a tool, where its own README opens with a warning or a limit that its page here
// left out. Said under the page's first lines, again above its start command, in the picker of the open-source page and in
// llms.txt. Every line is taken from the tool's README, guides or release notes, read on 29 December 2026, Orbit's again on 30 December (0.4.77). Take a line out
// when the README no longer says it. Made here and not in site/, so a site:sync keeps it.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DIST } from './paths.mjs';

const repo = slug => `https://github.com/just-every/run-${slug}`;

/**
 * `words` is plain text, `label` what stands in bold before it; `more` is where the tool itself says it in full. `first` stands under the start command: what to
 * do on the first screens to see the tool do its job once, walked on 29 December 2026 (Orbit 0.4.72, Oncall 0.5.100) and 31 December (Dial 0.5.37, Vector 0.5.5, Coaster 0.1.7).
 */
export const CAUTIONS = {
  // Named beside a product they do not fully replace: the job of it they leave out, read in each CONTRACT.md on 30 December 2026 (Dial, Vector and Coaster on 31 December).
  blotter: {
    label: 'What it leaves out today:',
    words:
      'Blotter files no tax returns and calculates no tax. It does not connect to QuickBooks, Xero, your tax software or your mailbox.',
  },
  satchel: {
    label: 'What it leaves out today:',
    words:
      'Satchel does not work out court deadlines: a person enters and confirms each one. It does not file with courts, and it does not sync with Google or Outlook mail and calendars.',
  },
  strap: {
    label: 'What it leaves out today:',
    words:
      'Strap does not charge memberships by itself: you take payments through the processor you use now and record them in Strap. It sends no text messages and has no phone app for members.',
  },
  placemat: {
    label: 'What it leaves out today:',
    words:
      'Placemat sends no text messages, and taking deposits is unfinished. It is not connected to Reserve with Google or to your point of sale.',
  },
  mallet: {
    label: 'What it leaves out today:',
    words:
      'Mallet does not text your customers and does not order from PartsTech, Nexpart or Worldpac. Taking cards through Stripe is unfinished.',
  },
  stall: {
    label: 'What it needs:',
    words:
      'Stall keeps its stock in Pier, another of our tools, so a shop needs both. Card payments go through your own Stripe account.',
  },
  dial: {
    label: 'What it leaves out today:',
    words:
      'Dial does not create Zoom or Microsoft Teams meetings: it adds Google Meet links, or you give your own meeting link. It checks Google Calendar; Outlook calendars are unfinished and iCloud calendars do not connect. It sends no text messages and takes no repeating bookings.',
    first:
      'Open the sign-in link it prints and save your profile with a time zone. Make an event type with a place that needs no calendar, such as In person, and publish it. Then open its booking link and book a time as a customer would. A copy on your own computer sends no email.',
  },
  vector: {
    label: 'What it leaves out today:',
    words:
      'Vector does not keep issues in step with GitHub or GitLab; pull requests on GitHub can be linked to its issues. It has no time tracking and no place where customers send in requests themselves. Issues from Jira and Linear come in from files you export, not over a live connection.',
    first:
      'Open the sign-in link it prints and choose Open my workspace. Choose New issue, then Intake, give it a title and a team, and create it. Under Make the triage call, assign it to yourself and choose Accept and route work. My work then shows it under Next.',
  },
  coaster: {
    label: 'What it leaves out today:',
    words:
      'Coaster does not pay your staff: you pay them outside it, then record the date and reference. It does not sync with QuickBooks Online or Xero; it connects to QuickBooks Desktop and gives you CSV files for other books. It issues no company cards.',
    first:
      'Open the sign-in link it prints, give your name and choose Finish setup. In Settings, name the business and add one expense category with its account and tax codes. Then choose New claim and add an expense. Before a claim can be submitted, somebody has to be set as its approving manager in Settings.',
  },
  orbit: {
    words:
      'You can load your customer lists into a new Orbit; load the people who asked not to be contacted first. If you have ever erased someone, take them out of every list before even a preview, or Orbit can bring them back. If a message to someone comes back twice, check that Orbit shows Do not contact for them; versions before 0.4.73 could miss it. Read the notes in your original files yourself too: a request to stop that stands only in a notes column does not become a stop in Orbit. Being on a list is not permission to write to someone.',
    more: [`${repo('orbit')}/blob/main/docs/imports/MOVING.md`, 'How to move your records in'],
    first:
      'Open the sign-in link it prints, give your name and a business name, and choose Finish setup. Then choose See an example: twelve made-up customers show how Orbit ranks deals and says why. That example sends no email.',
  },
  oncall: {
    words:
      'Oncall makes no phone calls, so keep a pager that rings beside it. A copy on your own computer pages nobody. Hosted with an email sender it pages by email, once a monitor sends it alerts.',
    more: [`${repo('oncall')}/blob/main/docs/paging.md`, 'How paging works'],
    first:
      'Open the sign-in link it prints and add a service, such as your website. Then choose New rota, name it, press Continue three times and choose Create rota. On call shows who has duty now and which hours have no backup.',
  },
  balm: {
    words: 'Balm is new. Keep real patient data out of it until your clinic has completed its own privacy review.',
  },
  pantry: {
    words:
      'Read the notes of version 0.3.42 before you keep real books in Pantry. It mends a fault that could put a card refund on the wrong credit, and its independent bookkeeping check was never finished.',
    more: [`${repo('pantry')}/blob/main/CHANGELOG.md`, 'Read the notes'],
  },
};

const line = ({ label = 'Before you use it:', words, more }, style) =>
  `<p class="measure"${style}><strong>${label}</strong> ${words}${more ? ` <a class="link" href="${more[0]}">${more[1]}</a>.` : ''}</p>`;

function one(html, file, spot, put) {
  if (html.match(new RegExp(spot.source, 'g'))?.length !== 1) throw new Error(`${file}: not one ${spot}`);
  return html.replace(spot, put);
}

/** Adds each line to its tool's page; answers on how many pages. Runs after the other scripts have changed the first lines. */
export function sayCautions() {
  for (const [slug, caution] of Object.entries(CAUTIONS)) {
    const file = `${slug}/index.html`;
    const path = join(DIST, file);
    let html = readFileSync(path, 'utf8');
    html = one(html, file, /<h1 class="h1">[^<]*<\/h1>\s*<p class="lede">[^<]*<\/p>/, whole =>
      `${whole}\n      ${line(caution, ' style="margin-top:var(--s4)"')}`);
    html = one(html, file, /<div class="cmd"><code>npx -y @runeditrun\/rer dev just-every\/run-[a-z]+<\/code><button type="button" data-copy>Copy<\/button><\/div>/, whole =>
      `${line(caution, '')}\n        ${whole}${caution.first ? `\n        <p>${caution.first}</p>` : ''}`);
    // The page of a tool that rings nobody cannot say that it replaces one that does.
    if (slug === 'oncall') {
      html = one(html, file, /Oncall replaces PagerDuty and Opsgenie\./, () =>
        'Oncall takes over the rota and the incident record from PagerDuty and Opsgenie, not their phone calls.');
    }
    writeFileSync(path, html);
  }
  return Object.keys(CAUTIONS).length;
}
