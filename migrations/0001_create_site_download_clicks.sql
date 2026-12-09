-- Daily installer button clicks on hardviz.com, counted by functions/dl/.
-- Aggregate counts only: no IP address, User-Agent, Referer, cookie or
-- identifier is stored. See docs/conversion-measurement.md.
CREATE TABLE site_download_clicks (
  day TEXT NOT NULL,       -- Asia/Tokyo date, YYYY-MM-DD
  version TEXT NOT NULL,   -- release version the page offered
  platform TEXT NOT NULL,  -- Platform value, e.g. windows, macOSAppleSilicon
  link_from TEXT NOT NULL, -- home / download_page / other
  source TEXT NOT NULL,    -- internal / external / none (where the Referer pointed)
  agent TEXT NOT NULL,     -- browser / bot (from the User-Agent)
  resolved TEXT NOT NULL,  -- asset / release_page (where the redirect went)
  count INTEGER NOT NULL CHECK (count > 0),
  PRIMARY KEY (day, version, platform, link_from, source, agent, resolved)
) WITHOUT ROWID;
