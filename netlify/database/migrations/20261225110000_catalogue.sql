ALTER TABLE files ADD COLUMN IF NOT EXISTS withdrawn boolean NOT NULL DEFAULT false;
ALTER TABLE files ADD COLUMN IF NOT EXISTS archive_requested boolean NOT NULL DEFAULT false;
ALTER TABLE files ADD COLUMN IF NOT EXISTS downloads integer NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS file_popularity ON files(status,downloads DESC);
CREATE TABLE IF NOT EXISTS file_ratings (
 fid text NOT NULL REFERENCES files(id) ON DELETE CASCADE,
 uid text NOT NULL, stars integer NOT NULL CHECK(stars BETWEEN 1 AND 5),
 PRIMARY KEY(fid,uid)
);
