CREATE TABLE temporary_files (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  name TEXT NOT NULL,
  mime TEXT NOT NULL,
  format TEXT NOT NULL,
  size INTEGER NOT NULL CHECK(size >= 0),
  r2_key TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX temporary_files_account ON temporary_files(account_id, id);
CREATE INDEX temporary_files_expiry ON temporary_files(expires_at);

CREATE TABLE processing_jobs (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  tool_id TEXT NOT NULL,
  state TEXT NOT NULL,
  progress REAL,
  result_key TEXT,
  error_code TEXT,
  error_message TEXT,
  created_at INTEGER NOT NULL,
  started_at INTEGER,
  finished_at INTEGER,
  expires_at INTEGER NOT NULL,
  idempotency_key TEXT
);
CREATE INDEX processing_jobs_account ON processing_jobs(account_id, id);
CREATE INDEX processing_jobs_expiry ON processing_jobs(expires_at);
CREATE UNIQUE INDEX processing_jobs_idempotency
  ON processing_jobs(account_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;
