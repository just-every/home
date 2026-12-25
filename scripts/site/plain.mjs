// What a tool is, said before what its agent does. People who look for a tool for their own Cloudflare account, and the
// assistants that search for them, read a page's title, its description and its first lines. On three tools' pages those
// spoke of agents first, and none said "Cloudflare". Three only, so that they can be compared with the rest. Every line
// here was checked against the tool's own README and guides on 25 December 2026. Made here and not in site/, so a
// site:sync keeps it; the headline and the line under it stay as they are.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DIST } from './paths.mjs';

const PLAIN = {
  happytohelp: {
    title: 'HappyToHelp: open source help desk for your own Cloudflare account',
    description:
      'Shared inbox, email, website chat and help center in your own Cloudflare account (Workers, D1, R2). Works with or without AI. MIT licence. A Zendesk and Intercom alternative.',
    words:
      'A shared inbox, website chat and help center for a small team, in your own Cloudflare account. There is no price per seat: you pay Cloudflare, from US$5 a month, and the email provider you choose. It works with people alone. If you want, your own Codex or Claude can draft replies and look into the bug behind a ticket.',
  },
  lamp: {
    title: 'Lamp: self-hosted status page on Cloudflare, Statuspage alternative',
    description:
      'Open source status page you run in your own Cloudflare account: incidents, maintenance, uptime history and email subscribers. MIT licence. An alternative to Atlassian Statuspage and Instatus.',
    words:
      'An open source status page in your own Cloudflare account, apart from your own servers. Customers subscribe by email to only the services they use. Lamp does not check your site itself: connect <a class="link" href="../uptime/">Uptime</a> or the checker you have. You pay Cloudflare, and an email provider if you send updates by email.',
  },
  uptime: {
    title: 'Uptime: self-hosted uptime monitoring on Cloudflare Workers',
    description:
      'Open source uptime monitoring in your own Cloudflare account. Checks websites, APIs and scheduled jobs; alerts by email, Slack or webhook once a failure is confirmed. MIT licence.',
    words:
      'Open source uptime monitoring that runs on Cloudflare Workers in your own account. It checks websites, APIs and scheduled jobs, up to once a minute, and alerts by email, Slack or webhook. It has no public status page: <a class="link" href="../lamp/">Lamp</a> is for that. You pay Cloudflare and your email provider.',
  },
};

/** Changes the title, the description and the first lines of the pages above. Runs before the head tags are made. */
export function sayPlainly() {
  const one = (html, slug, spot, put) => {
    if (html.match(new RegExp(spot.source, 'g'))?.length !== 1) throw new Error(`${slug}/index.html: not one ${spot}`);
    return html.replace(spot, put);
  };
  for (const [slug, { title, description, words }] of Object.entries(PLAIN)) {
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
    writeFileSync(path, html);
  }
  return Object.keys(PLAIN).length;
}
