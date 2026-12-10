ALTER TABLE sessions ADD COLUMN absolute_expires_at INTEGER;
ALTER TABLE sessions ADD COLUMN refresh_hash TEXT;
ALTER TABLE sessions ADD COLUMN library_hash TEXT;
CREATE INDEX sessions_absolute_expiry ON sessions(absolute_expires_at);
CREATE UNIQUE INDEX sessions_refresh_hash ON sessions(refresh_hash);
CREATE UNIQUE INDEX sessions_library_hash ON sessions(library_hash);

CREATE TABLE used_session_refreshes (
 refresh_hash TEXT PRIMARY KEY,
 session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
 used_at INTEGER NOT NULL
);
CREATE INDEX used_session_refreshes_session ON used_session_refreshes(session_id);
