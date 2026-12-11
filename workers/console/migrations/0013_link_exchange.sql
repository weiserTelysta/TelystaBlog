CREATE TABLE link_exchange_requests (
  id TEXT PRIMARY KEY,
  site_name TEXT NOT NULL,
  site_url TEXT NOT NULL,
  description TEXT NOT NULL,
  avatar_url TEXT,
  email TEXT,
  created_at INTEGER NOT NULL,
  handled_at INTEGER
);
CREATE INDEX link_exchange_recent ON link_exchange_requests (created_at DESC, id DESC);
