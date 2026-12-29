ALTER TABLE comments ADD COLUMN reply_to_id TEXT REFERENCES comments(id);
ALTER TABLE resource_comments ADD COLUMN reply_to_id TEXT REFERENCES resource_comments(id);
