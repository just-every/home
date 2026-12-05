-- The homepage A/B test (src/server/ab/, public/js/ab.js; report: npm run
-- ab:report). Counts only: one row per UTC day, arm and measure with how many
-- times it happened. No visitor id, page view id, IP address or user agent.
-- Measures: assigned, view, hero, cta, depth:NN, signup, and kept out of the
-- experiment forced and forced_signup (src/server/ab/counts.ts).
CREATE TABLE ab_counts (
  day TEXT NOT NULL,
  arm TEXT NOT NULL,
  measure TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, arm, measure)
) WITHOUT ROWID;

-- A waitlist row's arm (the homepage arm the address first joined from),
-- whether it was forced by ?v= (1: an f. cookie or a ?v= tab) rather than
-- assigned at random (0), and the ad parameters of the address the visitor landed on
-- (utm_*, and Google Ads' click ids gclid, gbraid and wbraid), so a sign-up
-- can be tied to the homepage and the ad that brought it.
ALTER TABLE waitlist ADD COLUMN arm TEXT;
ALTER TABLE waitlist ADD COLUMN ab_forced INTEGER NOT NULL DEFAULT 0;
ALTER TABLE waitlist ADD COLUMN utm_source TEXT;
ALTER TABLE waitlist ADD COLUMN utm_medium TEXT;
ALTER TABLE waitlist ADD COLUMN utm_campaign TEXT;
ALTER TABLE waitlist ADD COLUMN utm_content TEXT;
ALTER TABLE waitlist ADD COLUMN utm_term TEXT;
ALTER TABLE waitlist ADD COLUMN gclid TEXT;
ALTER TABLE waitlist ADD COLUMN gbraid TEXT;
ALTER TABLE waitlist ADD COLUMN wbraid TEXT;
