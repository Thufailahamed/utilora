CREATE TABLE api_keys (id TEXT PRIMARY KEY, account_id TEXT NOT NULL, digest TEXT NOT NULL UNIQUE, name TEXT NOT NULL, scopes TEXT NOT NULL, expires_at INTEGER, revoked_at INTEGER, daily_limit INTEGER NOT NULL CHECK(daily_limit>0));
CREATE TABLE usage_daily (account_id TEXT NOT NULL, day TEXT NOT NULL, used INTEGER NOT NULL CHECK(used>=0), PRIMARY KEY(account_id,day));
CREATE TABLE executions (id TEXT PRIMARY KEY, account_id TEXT NOT NULL, tool_id TEXT NOT NULL, interface TEXT NOT NULL, state TEXT NOT NULL, duration_ms INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE TABLE feedback (id TEXT PRIMARY KEY, message TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE feature_flags (id TEXT PRIMARY KEY, enabled INTEGER NOT NULL CHECK(enabled IN (0,1)));
CREATE INDEX executions_account ON executions(account_id,created_at);
