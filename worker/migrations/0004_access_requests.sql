-- "Request access" (docs/plans/request-access.md). Someone refused at sign-up asks the owner for
-- access; an approved row makes that email an original user, like one on ALLOWED_EMAILS.
-- `email` is stored lowercased: one request per address.
CREATE TABLE access_requests (
  id           TEXT PRIMARY KEY,
  email        TEXT NOT NULL UNIQUE,
  name         TEXT NOT NULL,
  requested_at INTEGER NOT NULL,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved')),
  approved_at  INTEGER
);
