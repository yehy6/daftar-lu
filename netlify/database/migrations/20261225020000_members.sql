CREATE TABLE member_accounts (
  id TEXT PRIMARY KEY CHECK (id LIKE 'member-%'),
  email TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
  name TEXT NOT NULL,
  salt TEXT NOT NULL,
  verifier TEXT NOT NULL,
  recovery_hash TEXT NOT NULL,
  created BIGINT NOT NULL
);
CREATE TABLE member_sessions (
  digest TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES member_accounts(id) ON DELETE CASCADE,
  expires BIGINT NOT NULL
);
CREATE INDEX member_sessions_account ON member_sessions(member_id);
CREATE INDEX member_sessions_expiration ON member_sessions(expires);
