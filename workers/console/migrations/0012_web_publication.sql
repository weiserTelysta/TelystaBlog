CREATE TABLE publication_passkeys (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES users(id),
 label TEXT NOT NULL,
 public_key BLOB NOT NULL,
 counter INTEGER NOT NULL CHECK(counter >= 0),
 transports TEXT NOT NULL,
 created_at INTEGER NOT NULL
);

CREATE TABLE publication_key_recovery (
 user_id TEXT PRIMARY KEY REFERENCES users(id),
 token_hash TEXT NOT NULL UNIQUE,
 expires_at INTEGER NOT NULL,
 used_at INTEGER
);

CREATE TABLE publication_challenges (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES users(id),
 session_id TEXT NOT NULL,
 credential_version INTEGER NOT NULL,
 scope TEXT NOT NULL,
 target TEXT NOT NULL,
 revision INTEGER,
 challenge TEXT NOT NULL UNIQUE,
 authorizing_key TEXT,
 recovery_hash TEXT,
 expires_at INTEGER NOT NULL,
 consumed_by TEXT
);
CREATE INDEX publication_challenges_expiry ON publication_challenges(expires_at);

CREATE TABLE post_publication_jobs (
 document_id TEXT NOT NULL,
 revision INTEGER NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('queued','checking','deploying','live','conflict','failed')),
 attempts INTEGER NOT NULL DEFAULT 0,
 next_attempt_at INTEGER NOT NULL DEFAULT 0,
 lease_until INTEGER NOT NULL DEFAULT 0,
 lease_token TEXT,
 branch TEXT,
 pr_number INTEGER,
 commit_sha TEXT,
 merged_sha TEXT,
 error_code TEXT,
 updated_at INTEGER NOT NULL,
 PRIMARY KEY(document_id,revision),
 FOREIGN KEY(document_id,revision) REFERENCES post_publication_snapshots(document_id,revision)
);
CREATE INDEX post_publication_pending ON post_publication_jobs(state,next_attempt_at,updated_at);

CREATE TABLE post_git_sync (
 id INTEGER PRIMARY KEY CHECK(id=1),
 last_commit TEXT,
 batch_commit TEXT,
 paths TEXT,
 position INTEGER NOT NULL DEFAULT 0,
 lease_until INTEGER NOT NULL DEFAULT 0,
 lease_token TEXT
);
INSERT INTO post_git_sync(id) VALUES (1);

CREATE TABLE post_git_conflicts (
 document_id TEXT PRIMARY KEY REFERENCES documents(id),
 commit_sha TEXT NOT NULL,
 source_path TEXT,
 source TEXT,
 source_hash TEXT,
 detected_at INTEGER NOT NULL
);

CREATE TABLE post_git_live_checks (
 document_id TEXT PRIMARY KEY REFERENCES documents(id),
 source_hash TEXT NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0,
 next_attempt_at INTEGER NOT NULL
);
