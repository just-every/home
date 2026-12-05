// The lineup and annual price labels are the ones the live site publishes.
// The names and accent colors come from released entries in data/tools.json.
export const tools = [
  ['slate', 'Notion', 'Slate', '#526f62', '$240/user'],
  ['nook', 'Slack', 'Nook', '#c24e5b', '$180/user'],
  ['happytohelp', 'Zendesk', 'HappyToHelp', '#8fe3ee', '$228–$1,380/user', '$228–1.4k'],
  ['dial', 'Calendly', 'Dial', '#dcab3c', '$192/user'],
  ['vector', 'Linear', 'Vector', '#2446dc', '$120/user'],
  ['orbit', 'HubSpot', 'Orbit', '#e85b1e', '$1,080–$1,800/user', '$1.1–1.8k'],
  ['cradle', 'Airtable', 'Cradle', '#d7f25b', '$240/user'],
  ['mango', 'Mailchimp', 'Mango', '#f6b828', '$240–$4,200', '$240–4.2k'],
  ['coaster', 'Expensify', 'Coaster', '#1e9e3a', '$60/user'],
  ['willow', 'BambooHR', 'Willow', '#b1054f', '$120/user', '$120'],
  ['spool', 'Sentry', 'Spool', '#f9d357', '$312'],
  ['uptime', 'Pingdom', 'Uptime', '#e8894f', '$120–$1,200', '$120–1.2k'],
].map(([slug, rented, name, accent, price, compact]) => ({
  slug, rented, name, accent, price, compact,
  mark: new URL(`../../marks/${slug}.svg`, import.meta.url).href,
  href: new URL(`../../${slug}/`, import.meta.url).href,
}));
