// The comparison pages (/compare/<slug>/), written by compare.mjs. Every price was read on the provider's own page
// on READ, and every limit of ours comes from the tool's own documentation at its current release. When one of them
// changes, change it here and move READ. Text is plain: compare.mjs escapes it.
export const READ = '30 December 2026';

export const COMPARISONS = [
  {
    slug: 'zendesk',
    tool: 'happytohelp',
    rival: 'Zendesk',
    job: 'support desk',
    description:
      'Zendesk charges per agent. HappyToHelp is an open source support desk with no seat price. What each costs, what HappyToHelp cannot do yet, and what moves across.',
    lede: 'Zendesk is a finished service you pay for by the agent. HappyToHelp is an open source support desk you own, with no price per seat and more to look after.',
    rows: [
      [
        'Price',
        'US$19 an agent a month for Support Team, US$55 for Suite Team and US$115 for Suite Professional, billed yearly. Five people on Suite Team come to US$275 a month.',
        'The software is free for any number of agents. You pay Cloudflare (its paid plan starts at US$5 a month), your email sender, and an AI provider if you want AI replies.',
      ],
      [
        'AI replies',
        'A few resolutions are included for each agent, then US$2.00 for each one, pay as you go.',
        'Your own key from OpenAI, Anthropic, Google or another provider, which bills you for use. Replies can go out by themselves, wait as drafts, or be off.',
      ],
      [
        'Channels',
        'Email, chat, messaging, phone and social.',
        'Email and website chat. Connections for SMS, WhatsApp, Instagram, Messenger, Slack and Microsoft Teams are built but not yet proven with live accounts. Phone support is unfinished.',
      ],
      ['Fixing the cause', 'Through apps that link a ticket to the tools your developers use.', 'You can hand a ticket to your own Codex or Claude, approve its fix, and answer from the same conversation.'],
      ['Code and data', 'Zendesk’s, in Zendesk’s cloud.', 'MIT licence. The code is in your GitHub and the data in your Cloudflare account.'],
    ],
    stay: [
      'You answer the phone from your support desk.',
      'You need a vendor’s compliance reports, or a desk with measured accessibility. HappyToHelp claims neither.',
      'Your team depends on apps from Zendesk’s marketplace.',
    ],
    choose: [
      'You pay for seats mostly so that people can look things up.',
      'Many of your tickets end in a code change.',
      'You want to change how the desk works, not only its settings.',
    ],
    moves:
      'HappyToHelp reads your Zendesk account: tickets, archived ones too, with their comments, people, organisations, ticket fields and Help Center articles. You review everything before it is imported, the import sends nobody a message, and you can undo it.',
    stays:
      'People in copy, followers, custom status labels, links between merged tickets and past SLA records stay in Zendesk. Rules arrive as drafts and forms arrive switched off.',
    proof: 'So far this move has been tested on made-up accounts, not on a customer’s. Keep Zendesk until you have checked yours.',
    preview:
      'Once your old tickets are in, your agent writes the answer it would have given to customers’ messages from up to the last 90 days, without seeing what your people wrote. You then read both side by side, wrong answers first. No customer hears anything.',
    previewLimit: 'Your agent judges its own answers, so read the wrong ones and the ones about money yourself.',
    keep: 'You do not have to move. HappyToHelp can also work beside the Zendesk you have: your agent sees who has waited longest, looks up how you answered the same question before, and leaves its answer on the ticket as a private note. Your team sends it, changes it or throws it away in Zendesk. Customers notice no change.',
    keepLimit:
      'You can do this today, without an invitation. You need HappyToHelp on your own computer or in your Cloudflare account, an agent such as Claude Code or Codex, and a key you make for it. Ask Zendesk first whether you may use your own OAuth client. It has been tried on a made-up Zendesk, not yet on a real account.',
    keepGuide: ['How to set it up', 'https://github.com/just-every/run-happytohelp/blob/main/docs/keep-your-desk.md'],
    sources: [['Zendesk pricing', 'https://www.zendesk.com/pricing/']],
  },
  {
    slug: 'statuspage',
    tool: 'lamp',
    rival: 'Statuspage',
    job: 'status page',
    description:
      'Statuspage charges by subscribers and team size. Lamp is an open source status page with no subscriber price. What each costs, what Lamp cannot do, and what moves across.',
    lede: 'Statuspage’s price rises with your subscribers and your team. Lamp is an open source status page in your own account, where neither changes the price.',
    rows: [
      [
        'Price',
        'Free for 100 subscribers and 2 team members. Then US$29 a month for 250 subscribers, US$99 for 1,000, US$399 for 5,000 and US$1,499 for 25,000.',
        'The software is free. You pay Cloudflare (its paid plan starts at US$5 a month) and the service that sends your email or texts.',
      ],
      [
        'Telling subscribers',
        'Email on Hobby. Texts and webhooks from Startup up.',
        'Email through Resend, SendGrid, Mailgun, Amazon SES or Postmark, texts through your own Twilio account, and webhooks. Each person can follow only the services they use.',
      ],
      [
        'Where incidents start',
        'Your team, or your monitoring through Statuspage’s API.',
        'Your team, or an alert from your monitoring, which opens a draft for a person to check. Lamp does not watch your services itself.',
      ],
      ['Private pages', 'Yes, on separate plans.', 'Only for people who sign in to your Lamp. A page your customers read is public.'],
      ['Code and data', 'Atlassian’s, in Atlassian’s cloud.', 'MIT licence. The code is in your GitHub and the data in your Cloudflare account.'],
    ],
    stay: [
      'You need a private page for customers, or a different page for each customer.',
      'You are happy inside the free plan.',
      'Your product runs on Cloudflare too, and you want your status page to stand somewhere else.',
    ],
    choose: [
      'Your next price step is there only because more people subscribed.',
      'You want agents to draft updates and a person to publish them.',
      'You want the page to look and work your way.',
    ],
    moves:
      'Components and groups, incident history at its original times, maintenance windows, and email, text and webhook subscribers with the services they follow. A dry run shows every record first. The import itself sends nothing, and nobody has to confirm again. Copy the list again whenever you like: whoever left the old page since then is stopped in Lamp too. While both pages run, one switch keeps Lamp from writing to anybody.',
    stays:
      'Private pages, IP restrictions and Slack subscribers do not come across. Old links to a statuspage.io address stop when you close that page, so move your own domain name over.',
    proof: 'So far this move has been tested on a made-up page, not on a customer’s. Only one page should send updates at a time.',
    preview:
      'Your agent runs up to 92 days of your old page’s incidents and maintenance through Lamp’s own rules. For each event you see what both pages would have shown, when, and how many people each would have told. Nothing is published and nobody is told.',
    previewLimit: 'It says where the old page did better and what it could not compare.',
    look: 'Want only a first look? Start Lamp on your own computer with the command below, give it the address of the website that links to your Statuspage, and tick “Bring its incident history too”. Your past incidents then stand in the history of a Lamp page on that computer. You need no key and no account with us, nobody is told, and your Statuspage stays as it is.',
    lookLimit:
      'It is a copy of that moment: finished incidents among the newest 50. Open incidents, maintenance and subscribers stay out, and every service starts as working. On 2 January 2027 we tried it with a large company’s public page, and 50 past incidents came across.',
    sources: [['Statuspage pricing', 'https://www.atlassian.com/software/statuspage/pricing']],
  },
  {
    slug: 'typeform',
    tool: 'pencil',
    rival: 'Typeform',
    job: 'form builder',
    description:
      'Typeform charges by responses. Pencil is an open source form builder you run yourself. What each costs, what Pencil leaves out, and which questions and answers move across.',
    lede: 'Typeform’s price follows how many answers you collect. Pencil is an open source form builder in your own account, with one question on the screen at a time.',
    rows: [
      [
        'Price',
        'Free for 10 responses a month. Billed yearly: US$28 a month for 100 responses, US$56 for 1,000 and US$91 for 10,000.',
        'The software is free and has no response plan. You pay Cloudflare (its paid plan starts at US$5 a month) and your email sender.',
      ],
      ['People', 'One user on Basic, three on Plus, five on Business.', 'No seat price. Everyone who signs in can see and change everything: there are no roles.'],
      [
        'Questions',
        'A wider choice, with file upload on paid plans and video.',
        '23 kinds, from short text and ratings to NPS, dates, postal addresses and matrix grids, with branching and calculations. No file upload.',
      ],
      ['Taking money', 'On paid plans.', 'Through your own Stripe account, in US dollars.'],
      ['Your branding', 'Typeform’s name comes off from Plus up.', 'Your name, colour and logo. No Pencil credit unless you switch it on.'],
      ['Code and data', 'Typeform’s, in Typeform’s cloud.', 'MIT licence. The code is in your GitHub and the answers in your Cloudflare account.'],
    ],
    stay: [
      'People send you files through your forms.',
      'Several teams share the account and must not see each other’s forms.',
      'You rely on Typeform’s built-in links to other products. Pencil has very few.',
    ],
    choose: [
      'You pay for a bigger plan in the months when more people answer.',
      'The answers are personal enough that you want them in your own account.',
      'You want an agent to build the form and read the results.',
    ],
    moves:
      'A form’s questions and jumps, from Typeform’s own form file, and its past answers from a CSV export. You review the result question by question before it becomes a draft.',
    stays:
      'File uploads, payments, matrix questions, pictures and video, calculations and links to other products do not come across. Phone and website questions become plain text.',
    proof: 'So far the questions have been tried on public forms and the answers only on example files, not on a customer’s account. Test your form before you publish it.',
    look: 'If your form is public, you can see its questions in Pencil without a key. Open api.typeform.com/forms/ in your browser with your form’s ID behind it (the part after /to/ in its link), and save what you see as a file ending in .json. Start Pencil on your own computer with the command below, choose “Import a form”, then Typeform, and give it that file as the form definition. You need no account with us, and your Typeform stays as it is.',
    lookLimit:
      'You get the questions and paths, not the answers, and a list of what was changed or left out. A question that quotes an earlier answer may need repair. On 2 January 2027 we tried 31 public forms, most of them Typeform’s templates. Pencil could read 28. It refused three whole, each time over something in a question, such as a text that was too long. We took two all the way to a draft.',
    sources: [['Typeform pricing', 'https://www.typeform.com/pricing']],
  },
  {
    slug: 'sentry',
    tool: 'spool',
    rival: 'Sentry',
    job: 'error tracking',
    description:
      'Sentry covers errors, traces, replay and logs. Spool is open source error tracking that takes the Sentry SDK you have. What each costs, what Spool drops, and how to try it.',
    lede: 'Sentry does far more than Spool. If exceptions are all you use it for, Spool does that part, open source and in your own account.',
    rows: [
      [
        'Price',
        'Free for one person and 5,000 errors a month. Then US$29 a month for Team and US$89 for Business, each with 50,000 errors and any number of people.',
        'The software is free. You pay Cloudflare: its paid plan starts at US$5 a month.',
      ],
      [
        'What it collects',
        'Errors, traces, session replay, logs, profiles and more.',
        'Exceptions, with short timing summaries and release health. Full traces, replay, profiles and logs are counted and dropped.',
      ],
      [
        'How much it keeps',
        'By plan.',
        'Up to 10,000 occurrences for each project, and up to 120 new ones a minute.',
      ],
      [
        'Running it yourself',
        'Possible: Sentry asks for at least 4 CPU cores and 16 GB of memory, under a licence that rules out competing with it.',
        'On Cloudflare, with no server to look after. MIT licence.',
      ],
      [
        'Languages',
        'Most of them, mobile and games included.',
        'JavaScript, Python, Go, Java, PHP, Ruby, Rust, .NET and Elixir, through Sentry’s own SDKs. Mobile apps and Unity have not been tried.',
      ],
      ['Working with agents', 'Sentry’s own agent, Seer, paid by use.', 'Your own coding agent gets a read-only key to one project’s issues and the evidence for each.'],
    ],
    stay: [
      'You use tracing, replay or logs to find problems.',
      'You have a mobile app to watch.',
      'One project can bring more than about 100 errors a minute. Spool stops counting each one soon after that.',
    ],
    choose: [
      'You open Sentry only to read stack traces.',
      'You want error data, with whatever customers typed into it, in your own account.',
      'You already run on Cloudflare Workers.',
    ],
    moves:
      'Your app keeps the Sentry SDK it has: you change the address it sends to (the DSN) and Spool receives its exceptions. Put the old address back and Sentry has them again. Spool can also import an organisation’s export, with its issues and their state.',
    stays:
      'Traces, replays, profiles, logs and dashboards stay in Sentry. Apps people have already installed keep sending to the old address, so keep Sentry until they are gone.',
    proof: 'The SDK switch is tested on every release. The import has been tested on made-up data, not yet on a customer’s export.',
    preview:
      'Your agent replays up to 500 past problems through Spool’s grouping, filters and alert rules in a temporary copy. For each one you see what both services did, whom each told and when, and which did better. It sends nothing.',
    previewLimit: 'Connect the app and set your alert rules first, or the answer is that nobody would have been told. It has not been tried with a real Sentry export yet.',
    sources: [
      ['Sentry pricing', 'https://sentry.io/pricing/'],
      ['Self-hosted Sentry', 'https://develop.sentry.dev/self-hosted/'],
    ],
  },
  {
    slug: 'uptimerobot',
    tool: 'uptime',
    rival: 'UptimeRobot',
    job: 'uptime monitoring',
    description:
      'UptimeRobot’s free plan covers 50 monitors every five minutes. Uptime is open source monitoring you run yourself. What each costs, what Uptime cannot do, and how to move.',
    lede: 'UptimeRobot’s free plan is generous, and for many small sites it is enough. Uptime is open source monitoring in your own account: checks every minute, no monitor plan, and fewer ways to reach you.',
    rows: [
      [
        'Price',
        'Free for 50 monitors checked every 5 minutes. Billed yearly: US$9 a month for 10 monitors every minute, US$35 for 100 every 30 seconds and US$65 for 200 every 15 seconds.',
        'The software is free and has no monitor plan. You pay Cloudflare (its paid plan starts at US$5 a month) and your email sender.',
      ],
      [
        'How often it checks',
        'Every 5 minutes on Free, down to every 15 seconds on Scale.',
        'At most once a minute on Cloudflare. A runner on a machine of your own can check every 5 seconds.',
      ],
      [
        'Where it checks from',
        'Its own data centers, with four regions to choose from: North America, Europe, Asia and Australia.',
        'Cloudflare’s network. Once it runs in your Cloudflare account, a website or keyword check can come from North America, Europe or Asia-Pacific, which leaves out Australia. Add a runner of your own for other places.',
      ],
      [
        'What it can check',
        'Websites, keywords, APIs, ports, ping, UDP, DNS, certificates, domain expiry and scheduled jobs.',
        'Websites, keywords, ports, DNS, certificates, domain expiry and scheduled jobs. Ping and UDP need a runner of your own.',
      ],
      [
        'How it tells you',
        'Email, text message, voice call and app integrations, more of them on the bigger plans.',
        'Email, Slack and signed webhooks. Texts only through a text message company you set up yourself. No calls, Teams or Discord.',
      ],
      ['Status page', 'Included, basic on Free.', 'Not included. Lamp, our status page, is a separate tool.'],
      ['Code and data', 'UptimeRobot’s, in its cloud.', 'MIT licence. The code is in your GitHub and the data in your Cloudflare account.'],
    ],
    stay: [
      'A check every five minutes is enough and you fit in the free plan.',
      'Somebody must be woken by a phone call when something breaks.',
      'You want checks from Australia without a machine of your own there.',
    ],
    choose: [
      'You want checks every minute on more sites than the small plans cover.',
      'You want every check result and incident kept in your own account.',
      'You want an agent to set up the checks and read the evidence.',
    ],
    preview:
      'Your agent sets up to a year of outages from your old service, 300 at a time, beside Uptime’s own checks and alert rules. For each one you see whether Uptime would have opened an incident and when it would have alerted. It alerts nobody.',
    previewLimit: 'A replay cannot find outages the old service missed. Run both side by side for that.',
    moves:
      'Website, keyword, port, ping, DNS and heartbeat monitors, with their tags, status codes and certificate reminders. You see every difference first, everything arrives paused, and you can undo the import.',
    stays:
      'Alert contacts, status pages, regions, maintenance windows, API checks with their secrets, and the addresses your scheduled jobs call: each job gets a new one.',
    proof: 'This move has not been tried with a real UptimeRobot account yet. Keep UptimeRobot running until the new checks have proved themselves.',
    sources: [['UptimeRobot pricing', 'https://uptimerobot.com/pricing/']],
  },
];
