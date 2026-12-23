CREATE TABLE IF NOT EXISTS passage_anchors (
 thread_kind TEXT NOT NULL CHECK(thread_kind IN ('post','resource')),
 thread_id TEXT NOT NULL,
 quote_hash TEXT NOT NULL,
 block_index INTEGER NOT NULL CHECK(block_index >= 0),
 quote_selector TEXT NOT NULL CHECK(json_valid(quote_selector)),
 created_at INTEGER NOT NULL,
 PRIMARY KEY (thread_kind, thread_id, quote_hash)
);
CREATE INDEX IF NOT EXISTS passage_anchors_thread_block ON passage_anchors(thread_kind, thread_id, block_index);

CREATE TABLE IF NOT EXISTS passage_reactions (
 thread_kind TEXT NOT NULL CHECK(thread_kind IN ('post','resource')),
 thread_id TEXT NOT NULL,
 quote_hash TEXT NOT NULL,
 anonymous_id TEXT NOT NULL,
 PRIMARY KEY (thread_kind, thread_id, quote_hash, anonymous_id),
 FOREIGN KEY (thread_kind, thread_id, quote_hash) REFERENCES passage_anchors(thread_kind, thread_id, quote_hash) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS passage_reaction_totals (
 thread_kind TEXT NOT NULL CHECK(thread_kind IN ('post','resource')),
 thread_id TEXT NOT NULL,
 quote_hash TEXT NOT NULL,
 count INTEGER NOT NULL CHECK(count >= 0),
 PRIMARY KEY (thread_kind, thread_id, quote_hash),
 FOREIGN KEY (thread_kind, thread_id, quote_hash) REFERENCES passage_anchors(thread_kind, thread_id, quote_hash) ON DELETE CASCADE
);
CREATE TRIGGER IF NOT EXISTS passage_reaction_insert AFTER INSERT ON passage_reactions BEGIN
 INSERT INTO passage_reaction_totals(thread_kind, thread_id, quote_hash, count)
 VALUES(NEW.thread_kind, NEW.thread_id, NEW.quote_hash, 1)
 ON CONFLICT(thread_kind, thread_id, quote_hash) DO UPDATE SET count = count + 1;
END;
CREATE TRIGGER IF NOT EXISTS passage_reaction_delete AFTER DELETE ON passage_reactions BEGIN
 UPDATE passage_reaction_totals SET count = count - 1
 WHERE thread_kind = OLD.thread_kind AND thread_id = OLD.thread_id AND quote_hash = OLD.quote_hash;
END;

CREATE TABLE IF NOT EXISTS resource_comments (
 id TEXT PRIMARY KEY,
 thread_id TEXT NOT NULL,
 author_id TEXT NOT NULL REFERENCES users(id),
 parent_id TEXT REFERENCES resource_comments(id),
 body TEXT NOT NULL,
 quote_selector TEXT CHECK (quote_selector IS NULL OR json_valid(quote_selector)),
 state TEXT NOT NULL DEFAULT 'visible' CHECK(state IN ('visible','hidden','deleted')),
 created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL,
 CHECK(length(body)<=4000 AND (state='deleted' OR length(body)>0))
);
CREATE INDEX IF NOT EXISTS resource_comments_thread_time ON resource_comments(thread_id,state,created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS resource_comments_author ON resource_comments(author_id,created_at DESC);
