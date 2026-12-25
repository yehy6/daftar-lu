CREATE TABLE publishers (
 uid TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, role TEXT NOT NULL DEFAULT 'publisher' CHECK(role IN ('publisher','admin')), name TEXT NOT NULL, faculty TEXT NOT NULL, bio TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('pending','approved','denied','suspended','invited')), updated BIGINT NOT NULL
);
CREATE TABLE files (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, author TEXT NOT NULL,
 featured INTEGER NOT NULL DEFAULT 0, title TEXT NOT NULL, uni TEXT NOT NULL, major TEXT NOT NULL, faculty TEXT NOT NULL, kind TEXT NOT NULL, year INTEGER NOT NULL,
 lang TEXT NOT NULL, pages INTEGER NOT NULL, cents INTEGER NOT NULL CHECK(cents BETWEEN 0 AND 50000),
 cover INTEGER NOT NULL, description TEXT NOT NULL, preview TEXT NOT NULL, created BIGINT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('review','published','declined','archived'))
);
CREATE INDEX catalog ON files(status,created DESC);
CREATE INDEX by_author ON files(owner,created DESC);
CREATE TABLE orders (
 id TEXT PRIMARY KEY, uid TEXT NOT NULL, cents INTEGER NOT NULL, state TEXT NOT NULL CHECK(state IN ('pending','paid','failed','revoked','free','demo')),
 created BIGINT NOT NULL, changed BIGINT NOT NULL, payment TEXT UNIQUE, url TEXT, mode TEXT NOT NULL
);
CREATE INDEX purchases ON orders(uid, created DESC);
CREATE TABLE items (
 oid TEXT NOT NULL REFERENCES orders(id), fid TEXT NOT NULL REFERENCES files(id), cents INTEGER NOT NULL,
 PRIMARY KEY(oid,fid)
);
CREATE INDEX item_file ON items(fid);
CREATE TABLE selections (uid TEXT NOT NULL, fid TEXT NOT NULL, list TEXT NOT NULL CHECK(list IN ('saved','cart')), PRIMARY KEY(uid,fid,list));
CREATE TABLE issues (id TEXT PRIMARY KEY, uid TEXT NOT NULL, email TEXT NOT NULL, content TEXT NOT NULL, created BIGINT NOT NULL, resolved INTEGER NOT NULL DEFAULT 0);
CREATE TABLE throttles (k TEXT PRIMARY KEY, n INTEGER NOT NULL, expires BIGINT NOT NULL);
CREATE INDEX purge_throttles ON throttles(expires);
CREATE UNIQUE INDEX pending_order ON orders(uid,mode) WHERE state='pending';
CREATE TABLE preferences(uid TEXT PRIMARY KEY,nickname TEXT NOT NULL DEFAULT '',faculty TEXT NOT NULL,uni TEXT NOT NULL, major TEXT NOT NULL,year INTEGER NOT NULL);
CREATE TABLE activity (id TEXT PRIMARY KEY, actor TEXT NOT NULL, operation TEXT NOT NULL, subject TEXT NOT NULL, detail TEXT NOT NULL, created BIGINT NOT NULL);
CREATE INDEX recent_activity ON activity(created DESC);
CREATE INDEX browse_files ON files(status,uni,major,year,created DESC);
CREATE INDEX featured_files ON files(status,featured,created DESC);
ALTER TABLE publishers ADD COLUMN share_bps INTEGER CHECK(share_bps BETWEEN 0 AND 10000);
ALTER TABLE items ADD COLUMN publisher_cents INTEGER CHECK(publisher_cents BETWEEN 0 AND cents);
CREATE INDEX settlement_time ON orders(state,mode,changed);
CREATE TABLE upload_parts(uid TEXT NOT NULL, batch TEXT NOT NULL, part INTEGER NOT NULL, data BYTEA NOT NULL, expires BIGINT NOT NULL, PRIMARY KEY(uid,batch,part));
CREATE INDEX upload_expiry ON upload_parts(expires);
