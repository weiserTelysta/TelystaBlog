CREATE TABLE publication_verifications (
 session_id TEXT PRIMARY KEY REFERENCES sessions(id) ON DELETE CASCADE,
 credential_version INTEGER NOT NULL,
 challenge_id TEXT NOT NULL UNIQUE,
 digest TEXT,
 sent_at INTEGER NOT NULL,
 code_expires_at INTEGER NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
 verified_until INTEGER NOT NULL DEFAULT 0
);
