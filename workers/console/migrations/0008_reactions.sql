CREATE TABLE IF NOT EXISTS reactions (
 kind TEXT NOT NULL,
 target_id TEXT NOT NULL,
 anonymous_id TEXT NOT NULL,
 PRIMARY KEY (kind, target_id, anonymous_id)
);
CREATE TABLE IF NOT EXISTS reaction_totals (
 kind TEXT NOT NULL,
 target_id TEXT NOT NULL,
 count INTEGER NOT NULL CHECK(count >= 0),
 PRIMARY KEY (kind, target_id)
);
CREATE TRIGGER IF NOT EXISTS reaction_insert AFTER INSERT ON reactions BEGIN
 INSERT INTO reaction_totals(kind, target_id, count) VALUES(NEW.kind, NEW.target_id, 1)
 ON CONFLICT(kind, target_id) DO UPDATE SET count = count + 1;
END;
CREATE TRIGGER IF NOT EXISTS reaction_delete AFTER DELETE ON reactions BEGIN
 UPDATE reaction_totals SET count = count - 1 WHERE kind = OLD.kind AND target_id = OLD.target_id;
END;
