// What a tool is, said before what its agent does. People who look for a tool for their own Cloudflare account, and the
// assistants that search for them, read a page's title, its description and its first lines. On three tools' pages those
// spoke of agents first, and none said "Cloudflare". Three only, so that they can be compared with the rest. Every line
// here was checked against the tool's own README and guides on 25 December 2026. Made here and not in site/, so a
// site:sync keeps it; the headline and the line under it stay as they are.
// `first` stands under the start command: what to do on the first screen to see the tool do its job once. Each was walked
// from the command to that result on 26 December 2026 (Uptime 0.5.100, Lamp 1.11.120, HappyToHelp 0.4.141). Walk it again
// before changing a line, or when a release changes the first screens.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { FORM as PLAN_REQUEST } from './films.mjs';
import { DIST } from './paths.mjs';

const PLAIN = {
  happytohelp: {
    title: 'HappyToHelp: open source help desk for your own Cloudflare account',
    description:
      'Shared inbox, email, website chat and help center in your own Cloudflare account (Workers, D1, R2). Works with or without AI. MIT licence. A Zendesk and Intercom alternative.',
    words:
      'A shared inbox, website chat and help center for a small team, in your own Cloudflare account. There is no price per seat: you pay Cloudflare, from US$5 a month, and the email provider you choose. It works with people alone. If you want, your own Codex or Claude can draft replies and look into the bug behind a ticket.',
    first:
      'The first start takes two to three minutes. Open the sign-in link it prints, choose See everything in Setup, then Open test chat. Write a question as a customer would: it lands in your inbox, and your answer shows in the chat. You need no website, AI key or email provider for this, and no email is sent.',
    // For a team that keeps its desk: the tool's docs/keep-your-desk.md, read 1 January 2027 (0.4.168). It says what was
    // tried and on what; take the last sentence but one out when a real desk has been worked on.
    beside:
      '<strong>Keeping Zendesk or Freshdesk?</strong> HappyToHelp can work beside it. Your agent reads the tickets that wait there and leaves its answer as a private note. Your team sends it, changes it or throws it away. So far this was tried on made-up accounts, not on a real one. <a class="link" href="https://github.com/just-every/run-happytohelp/blob/main/docs/keep-your-desk.md">How to set it up</a>.',
  },
  lamp: {
    title: 'Lamp: self-hosted status page on Cloudflare, Statuspage alternative',
    description:
      'Open source status page you run in your own Cloudflare account: incidents, maintenance, uptime history and email subscribers. MIT licence. An alternative to Atlassian Statuspage and Instatus.',
    words:
      'An open source status page in your own Cloudflare account, apart from your own servers. Customers subscribe by email to only the services they use. Lamp does not check your site itself: connect <a class="link" href="../uptime/">Uptime</a> or the checker you have. You pay Cloudflare, and an email provider if you send updates by email.',
    first:
      'The first start takes about two minutes. Open the sign-in link it prints and give your website’s address: Lamp makes a status page with your name and colour. Then add a service under Components and publish a test incident, choosing that service and its state, to see what customers would read. No email is sent.',
  },
  uptime: {
    title: 'Uptime: self-hosted uptime monitoring on Cloudflare Workers',
    description:
      'Open source uptime monitoring in your own Cloudflare account. Checks websites, APIs and scheduled jobs; alerts by email, Slack or webhook once a failure is confirmed. MIT licence.',
    words:
      'Open source uptime monitoring that runs on Cloudflare Workers in your own account. It checks websites, APIs and scheduled jobs, up to once a minute, and alerts by email, Slack or webhook. It has no public status page: <a class="link" href="../lamp/">Lamp</a> is for that. You pay Cloudflare and your email provider.',
    first:
      'The first start takes about two minutes, on Windows with WSL2 up to four. Open the sign-in link it prints, type your website’s address and press Check. Uptime proposes a few checks; start them, and the first results show within a minute or so. Checks run only while that terminal is open and your computer is awake, until you put Uptime in your Cloudflare account, and this copy sends no email. After Ctrl+C, the same command from the same folder brings your checks back.',
  },
};

/** Changes the title, the description and the first lines of the pages above. Runs before the head tags are made. */
export function sayPlainly() {
  const one = (html, slug, spot, put) => {
    if (html.match(new RegExp(spot.source, 'g'))?.length !== 1) throw new Error(`${slug}/index.html: not one ${spot}`);
    return html.replace(spot, put);
  };
  for (const [slug, { title, description, words, first, beside }] of Object.entries(PLAIN)) {
    const path = join(DIST, slug, 'index.html');
    let html = readFileSync(path, 'utf8');
    html = one(html, slug, /<title>[^<]*<\/title>/, () => `<title>${title} | JustEvery</title>`);
    html = one(html, slug, /<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${description}">`);
    html = one(
      html,
      slug,
      /(<h1 class="h1">[^<]*<\/h1>\s*<p class="lede">[^<]*<\/p>)/,
      whole => `${whole}\n      <p class="measure" style="margin-top:var(--s4)">${words}</p>`
    );
    // Below the buttons, so that the demo stays as near as it was.
    if (beside) {
      html = one(html, slug, /<ul class="meta"><li>Version [^<]*<\/li>.*?<\/ul>/, whole =>
        `${whole}\n      <p class="measure" id="keep-your-desk" style="margin-top:var(--s4)">${beside}</p>`);
    }
    html = one(
      html,
      slug,
      /(<div class="cmd"><code>npx -y @runeditrun\/rer dev just-every\/run-[a-z]+<\/code><button type="button" data-copy>Copy<\/button><\/div>)/,
      whole => `${whole}\n        <p>${first}</p>`
    );
    // The /uptime/#keep-h link lands below the film. Pencil asks about work by category.
    if (slug === 'uptime') {
      html = one(
        html, slug, /Have agents run Uptime in your own accounts[^<]+/,
        'Run Uptime yourself for free or ask for help. You keep the code.'
      );
      html = one(
        html,
        slug,
        /<h3 class="h3">Have agents run it<\/h3>\s*<p>Agents set up Uptime [^<]+<\/p>\s*<div class="btn-row">(.*?)<\/div>/,
        (_, links) => `<h3 class="h3">Assisted (by invitation)</h3>
        <p>Your agent runs on your computer and sets up Uptime in your Cloudflare account.</p>
        <p id="uptime-request">You can ask without installing anything. When the form asks what to hand over first, choose <strong>Uptime&nbsp;alerts</strong>.</p>
        <a class="btn btn-ink" href="${PLAN_REQUEST}" aria-describedby="uptime-request">Open the plan request form</a>
        <div class="link-row">${links.replace(/class="btn(?: btn-ink)?"/g, 'class="link"')}</div>`
      );
    }
    writeFileSync(path, html);
  }
  return Object.keys(PLAIN).length;
}
