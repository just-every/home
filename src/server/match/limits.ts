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
    'Email and website chat; its phone support is unfinished. AI replies are off, wait as drafts or go out by themselves, as the owner chooses.',
  nook: 'It notifies people by email and browser push only, both off by default. It sends no text messages or native mobile push, and never pages anyone.',
  lamp: 'It does not monitor or probe services, schedule on-call or page anyone, phone anyone, or host private status pages for customers; its protected pages are only for people who sign in to that Lamp. Texts to subscribers go through your own Twilio account.',
  cradle:
    'It does not sync two ways with spreadsheets or other tools, track general tasks, run content calendars or feedback tracking, publish public views, or ship native mobile apps.',
  vector:
    'It has no roadmaps, Gantt charts or time tracking, no customer portals or public roadmaps, no AI triage, and no built-in Sentry, Slack, GitLab, Jira or email integrations.',
  slate:
    'One workspace per install; no template marketplace, screen recorder or native mobile app.',
  pencil:
    'It takes payments only through your own Stripe account, in US dollars. It does not take orders, book appointments, accept file uploads, signatures, video or audio answers, or offer single sign-on.',
  orbit:
    'Before loading a customer list, take out anyone erased earlier, or Orbit can bring them back. It sends no bulk campaigns or sequences and does no autonomous outreach or SMS, phone or social sending; it has no revenue forecasting, hosted forms, landing pages, ads or attribution.',
  mango:
    'It sends no order, shipping or account messages and nothing without your approval. It has signup forms, signup landing pages and a welcome series; it runs no social or ad campaigns.',
  dial: 'One host per install: no team round-robin, group events or classes, payments, recurring bookings, or SMS, WhatsApp or phone reminders.',
  penny:
    'It is not a support inbox, survey or NPS tool, community chat or forum, and it has no AI classification or scoring, Gantt charts or sprint planning.',
  oncall:
    'Paging is off until you set it up, and your existing pager stays in charge. A hosted copy with a mail sender can page responders by email, and its owner by text through Run Edit Run. It makes no phone calls, sends no push alerts and does not watch sites or services itself: it needs a monitor that sends it alerts.',
  spool:
    'It handles errors only (other Sentry telemetry is counted and discarded), and it never pages anyone.',
  cabin:
    'Airbnb, Vrbo and Booking.com calendars sync by iCal, not partner APIs, so prices and messages do not flow through them; it has no dynamic pricing, no live QuickBooks Online connection (QuickBooks gets export files), no owner disbursements or lodging-tax filing, and no review replies.',
  chest:
    'It does not preview every file type or apply statutory retention and automatic destruction.',
  coffer:
    'For US nonprofits: no PayPal, Venmo or text-to-give, no live QuickBooks Online connection, no native phone apps, prospect research, grants or planned giving, and it gives no tax advice or values non-cash gifts.',
  easel:
    'One company only: no multi-entity consolidation or currency conversion, no posting journals or correcting the ledger, no payroll, tax or statutory statements, and it does not run spreadsheet formulas or macros.',
  pier: 'Finished-goods wholesale for one US business: no manufacturing or assemblies, serial or expiry tracking, payments, general ledger or tax filing; the books stay in QuickBooks Online or Xero.',
  purse:
    'It does not execute payments, post to accounting, determine tax, find suppliers, or send supplier messages or negotiate for you.',
  willow:
    'It does not calculate payroll, tax or payments, track applicants, rank candidates, or apply statutory entitlement rules; it carries payroll, benefits and access changes to the providers you already use.',
  beam: 'It builds courses from your own procedures; no accreditation or statements of competence, SCORM or xAPI playback, course sales, or learners who are children.',
  coaster:
    'It records reimbursement but never moves money or makes payment files; no card issuing or feeds, payroll, travel booking, multi-currency claims, receipt reading by OCR or model, accounting software sync or tax determination. Finance exports a CSV.',
  gasket:
    'One site only: it never certifies equipment as safe or compliant, takes no sensor or IoT feeds and controls no equipment, and has no purchasing, costs, depreciation or contractor work for customers.',
  gauge:
    'It prepares billing packets but issues no tax or statutory invoices, takes no payments, runs no payroll and handles no retainers; it connects to no accounting providers.',
  glove:
    'It is not a full accounting or tax system; invoices and payments sync to QuickBooks Online for the books.',
  balm: 'Built for US therapy clinics (PT, OT and speech); it does no prescribing or clinical decision support. It is new: real patient data stays out of it until the clinic has completed its own privacy review.',
  larder:
    "It does not keep statutory books, file tax, run payroll, post journals, handle multiple entities or currencies, schedule by finite capacity, or certify regulated quality or recalls; it hands off to the accountant's own ledger.",
  locket:
    'It organises and prepares agreements but gives no legal advice, does not sign or re-sign anything, and does not validate signatory authority; signing happens in the service you already use.',
  lodge:
    'It sends no email and syncs no calendars; it does not reject, rank or score candidates automatically, record or run interviews, do background checks, payroll, employee records or e-signature, or post to job boards.',
  nectar:
    'It never collects payments, holds cards or retries charges, and sends no invoices or reminders; no merchant-of-record service, revenue recognition, multiple entities or currencies, and tax only for one declared US state policy.',
  pantry:
    'One business in one currency, chosen at set-up; US tax forms, state sales tax, check printing and card payments through Stripe are for US businesses in USD. No payment initiation, tax filing or advice, conversion between currencies, multi-entity consolidation or inventory valuation, and it does not run payroll (Gusto does). Before real books go in: version 0.3.42 mends a fault that could put a card refund on the wrong credit, and its independent bookkeeping check was never finished.',
};
