/**
 * What each product does not do (and, where a search would stretch it, the
 * exact scope it does cover), from its own seed.json and CONTRACT.md. Only
 * the matcher reads these, on the server, so a reason never claims more than
 * is true. Every seed in src/data/seeds.ts needs an entry: the catalogue
 * refuses to build without one.
 */
export const seedLimits: Readonly<Record<string, string>> = {
  buoy: 'Customer success and renewals for B2B subscriptions. It reads billing evidence; payments, subscription changes and general marketing campaigns stay in their own systems.',
  lanyard:
    'Scheduling and timekeeping for US hourly teams. It hands approved hours to payroll; it does not calculate payroll or move wages.',
  terrace:
    'US residential property management. It is not a commercial-property, HOA or short-term vacation-rental system.',
  uptime:
    'Its checks are scheduled HTTP(S), keyword, port, DNS, certificate, domain-expiry, heartbeat and browser-flow checks, and it alerts by email, signed webhook or Slack. It never phones, texts or pages anyone itself, has no on-call escalation, does not connect to databases itself and publishes no status page.',
  happytohelp:
    'Email and website chat; its phone support is unfinished. AI replies are off, wait as drafts or go out by themselves, as the owner chooses. A team that keeps Zendesk or Freshdesk can use it beside that desk: their own Codex or Claude leaves replies there as private notes, and the team sends them. That was tried only on made-up accounts so far.',
  nook: 'It notifies people by email and browser push only, both off by default. It sends no text messages or native mobile push, and never pages anyone.',
  lamp: 'It does not monitor or probe services, schedule on-call or page anyone, phone anyone, or host private status pages for customers; its protected pages are only for people who sign in to that Lamp. Texts to subscribers go through your own Twilio account.',
  cradle:
    'It syncs records with Google Calendar and Outlook calendars and has public forms you can share by link, but it does not sync tables two ways with spreadsheets or other databases, embed views in other sites, track general tasks, run content calendars or feedback tracking, or ship native mobile apps.',
  vector:
    'It has a timeline and calendar view and brings issues in from Jira by CSV, and it posts to Slack and links errors from Sentry and Datadog. It has no roadmap timeline or time tracking, no customer portals or customer requests, no AI triage, and no GitHub App or GitLab sync.',
  slate:
    'One workspace per install; no template marketplace, screen recorder or native mobile app.',
  pencil:
    'It takes payments only through your own Stripe account, in US dollars. It does not take orders, book appointments, accept file uploads, signatures, video or audio answers, or offer single sign-on.',
  orbit:
    'Before loading a customer list, take out anyone erased earlier, or Orbit can bring them back. It has a weighted sales forecast with quotas, and forms for your website that bring enquiries in. It sends no bulk campaigns; sequences of several emails are unfinished. It does no autonomous outreach or SMS or social sending, and has no ads or attribution.',
  mango:
    'It sends no order, shipping or account messages and nothing without your approval. It has signup forms, signup landing pages and a welcome series, but no abandoned-cart series; its text messages go to Australian numbers only. It runs no social or ad campaigns.',
  dial: 'It takes payments and deposits through your own Stripe account, charges late-cancellation and no-show fees, offers free group sessions with a set number of seats, and an agent can set up several hosts and a page they share. It has no recurring bookings, no Zoom or Teams meetings, and no SMS, WhatsApp or phone reminders. Microsoft calendars are unfinished.',
  penny:
    'It is not a support inbox, survey or NPS tool, community chat or forum, and it has no AI classification or scoring, Gantt charts or sprint planning.',
  oncall:
    'Paging is off until you set it up, and your existing pager stays in charge. A hosted copy with a mail sender can page responders by email, and its owner by text through Run Edit Run. It makes no phone calls, sends no push alerts and does not watch sites or services itself: it needs a monitor that sends it alerts.',
  spool:
    'It handles errors only (other Sentry telemetry is counted and discarded), and it never pages anyone.',
  cabin:
    'Airbnb, Vrbo and Booking.com calendars sync by iCal; its direct connections to them are unfinished, so do not count on prices and messages flowing through them. It posts books to QuickBooks Online once the owner approves each batch. It has no live dynamic pricing, no owner disbursements or lodging-tax filing, and does not post review replies.',
  chest:
    'It does not preview every file type or apply statutory retention and automatic destruction.',
  coffer:
    'For US nonprofits. It takes text-to-give through your own Twilio number, records planned gifts and in-kind gifts, and syncs with QuickBooks Online. It tracks the grants a nonprofit applies for, from foundations and companies: deadlines, documents, status, payments and reports. It has no PayPal or Venmo and no native phone apps, and it gives no tax advice and does not value non-cash gifts.',
  easel:
    'It plans in several currencies, has formulas of your own and imports a spreadsheet model with its formulas; it reads actuals from QuickBooks Online. Consolidating several companies is unfinished. It posts no journals and does not correct the ledger, runs no payroll, files no tax or statutory statements, and runs no spreadsheet macros.',
  pier: 'It keeps stock by serial number, lot and expiry date, for one US business that sells finished goods. It builds kits and bundles from stocked goods. It does no manufacturing, keeps no general ledger and files no tax; card payments are unfinished. Its books go to Pantry or out as CSV; direct connections to QuickBooks Online and Xero are unfinished.',
  purse:
    'It asks suppliers for quotes and records their answers, and exports invoices for accounting as CSV. It does not execute payments, connect to accounting software, determine tax, find new suppliers or negotiate for you.',
  willow:
    'It does not calculate payroll, tax or payments, track applicants, rank candidates, or apply statutory entitlement rules; it carries payroll, benefits and access changes to the providers you already use.',
  beam: 'It builds courses from your own procedures and plays SCORM 1.2 and SCORM 2004 courses; xAPI is unfinished. It gives no accreditation or statements of competence, sells no courses, and is not for learners who are children.',
  coaster:
    'It records reimbursement but never moves money or makes payment files. It takes claims in foreign currencies, matches receipts to card transactions, and connects to QuickBooks Desktop. It issues no cards, runs no payroll, books no travel, determines no tax and does not sync with QuickBooks Online or Xero; reading receipts automatically is unfinished.',
  gasket:
    'One site only. It has purchase orders with spend approval, and keeps labor, parts and contractor costs by repair and by asset. It never certifies equipment as safe or compliant, takes no sensor or IoT feeds and controls no equipment, and has no depreciation.',
  gauge:
    'It bills recurring retainers and prepares numbered invoices from approved time. Card and bank payment through Stripe is unfinished. It works out no sales tax, runs no payroll and connects to no accounting software.',
  glove:
    'It is not a full accounting or tax system. It takes no live card payments, cannot connect to a live QuickBooks company (invoices go out as CSV) and runs no payroll; no assistant answers calls.',
  balm: 'Built for US therapy clinics (PT, OT and speech); it does no prescribing or clinical decision support. It is new: real patient data stays out of it until the clinic has completed its own privacy review.',
  larder:
    "It schedules by finite capacity and quotes in a customer's own currency, with its own books in US dollars. It does not keep statutory books, file tax, run payroll, post journals, handle several companies, or certify regulated quality or recalls; it hands off to the accountant's own ledger.",
  locket:
    'It organises and prepares agreements but gives no legal advice, does not sign or re-sign anything, and does not validate signatory authority; signing happens in the service you already use.',
  lodge:
    'It has its own e-signature for offer letters, a job board for your website, and lets candidates pick an interview time; emails to applicants are off until an admin turns them on. It does not reject, rank or score candidates automatically, record or run interviews, sync calendars, do background checks, payroll or employee records, or post to outside job boards such as LinkedIn or Indeed.',
  nectar:
    "It keeps ASC 606 revenue schedules, sends invoices, has payment links, and can charge a customer's saved card through your own Stripe account, and retry a failed one, when the owner confirms; collecting, retrying and reminding with nobody confirming is unfinished. It is no merchant of record, and sales tax through a tax provider is unfinished.",
  pantry:
    'One business in one currency, chosen at set-up; US tax forms, state sales tax, check printing and card payments through Stripe are for US businesses in USD. No payment initiation, tax filing or advice, conversion between currencies, multi-entity consolidation or inventory valuation, and it does not run payroll (Gusto does). Before real books go in, read the notes of 0.3.42 and 0.3.43: version 0.3.42 mends a fault that could put a card refund on the wrong credit, and its independent bookkeeping check was never finished.',
};
