-- Drafts never overwrite a queued snapshot. Git remains the public source.
CREATE TABLE site_display (
 id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL DEFAULT 0,
 payload TEXT, live_hash TEXT NOT NULL, live_revision INTEGER NOT NULL DEFAULT 0
);
INSERT INTO site_display(id,live_hash) VALUES(1,'66bdf02ba66ace3826d10dbfe28716c6166299787bb349d1ac8591ea6bc5aba0');
CREATE TABLE display_jobs (
 document_id TEXT NOT NULL DEFAULT 'site_DISPLAY' CHECK(document_id='site_DISPLAY'),
 revision INTEGER PRIMARY KEY, source TEXT NOT NULL, base_hash TEXT NOT NULL, source_hash TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'queued', attempts INTEGER NOT NULL DEFAULT 0,
 next_attempt_at INTEGER NOT NULL DEFAULT 0, lease_until INTEGER NOT NULL DEFAULT 0,
 lease_token TEXT, branch TEXT, pr_number INTEGER, commit_sha TEXT, merged_sha TEXT,
 error_code TEXT, updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX single_display_release ON display_jobs(document_id) WHERE state IN ('queued','checking','deploying');
