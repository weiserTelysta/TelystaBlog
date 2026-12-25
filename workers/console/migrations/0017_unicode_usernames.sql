ALTER TABLE users ADD COLUMN username_new TEXT COLLATE NOCASE CHECK(username_new IS NULL OR (
 length(username_new) BETWEEN 1 AND 24
 AND username_new = lower(username_new)
 AND username_new NOT GLOB '*[ 	<>''"\/@;]*'
));

UPDATE users SET username_new = username;

DROP INDEX IF EXISTS users_username;
ALTER TABLE users DROP COLUMN username;
ALTER TABLE users RENAME COLUMN username_new TO username;

CREATE UNIQUE INDEX users_username ON users(username) WHERE username IS NOT NULL;
