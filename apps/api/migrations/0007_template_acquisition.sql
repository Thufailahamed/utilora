CREATE TABLE template_sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  homepage TEXT NOT NULL,
  terms_url TEXT NOT NULL,
  discovery_url TEXT,
  status TEXT NOT NULL CHECK(status IN ('approved','research-only','rejected','deprecated')),
  region TEXT NOT NULL DEFAULT '',
  languages_json TEXT NOT NULL DEFAULT '[]',
  methods_json TEXT NOT NULL DEFAULT '[]',
  license_policy TEXT NOT NULL,
  rate_limit TEXT NOT NULL,
  robots_policy TEXT NOT NULL,
  commercial_use TEXT NOT NULL DEFAULT 'unknown',
  modification TEXT NOT NULL DEFAULT 'unknown',
  redistribution TEXT NOT NULL DEFAULT 'unknown',
  competing_use TEXT NOT NULL DEFAULT 'unknown',
  embedded_asset_policy TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL,
  notes_json TEXT NOT NULL DEFAULT '[]',
  verification_date TEXT NOT NULL,
  last_checked_at INTEGER,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL
);
CREATE INDEX template_sources_status ON template_sources(status);

CREATE TABLE template_candidates (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source_file_url TEXT NOT NULL,
  title TEXT NOT NULL,
  author TEXT,
  format TEXT NOT NULL,
  license TEXT NOT NULL,
  license_url TEXT,
  lifecycle TEXT NOT NULL CHECK(lifecycle IN ('discovered','license_review','approved_for_import','downloaded','converted','quality_review','approved_for_publication','published','rejected','quarantined','takedown')),
  status_reason TEXT,
  rejection_reason TEXT,
  duplicate_of TEXT,
  quality_score REAL CHECK(quality_score IS NULL OR (quality_score >= 0 AND quality_score <= 100)),
  quality_json TEXT NOT NULL DEFAULT '{}',
  license_evidence_json TEXT NOT NULL DEFAULT '{}',
  attribution TEXT,
  preview_key TEXT,
  source_object_key TEXT,
  definition_key TEXT,
  source_sha256 TEXT,
  source_bytes INTEGER NOT NULL DEFAULT 0 CHECK(source_bytes >= 0),
  metadata_json TEXT NOT NULL DEFAULT '{}',
  discovered_at TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  published_at INTEGER,
  rejected_at INTEGER,
  takedown_at INTEGER,
  FOREIGN KEY(source_id) REFERENCES template_sources(id)
);
CREATE INDEX template_candidates_source ON template_candidates(source_id);
CREATE INDEX template_candidates_lifecycle ON template_candidates(lifecycle);
CREATE INDEX template_candidates_quality ON template_candidates(quality_score);

CREATE TABLE template_import_jobs (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('queued','processing','converted','failed','cancelled')),
  stage TEXT,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts >= 0),
  error_code TEXT,
  error_message TEXT,
  requested_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  started_at INTEGER,
  finished_at INTEGER
);
CREATE INDEX template_import_jobs_state ON template_import_jobs(state, created_at);

CREATE TABLE template_license_events (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL,
  action TEXT NOT NULL,
  actor TEXT NOT NULL,
  detail TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX template_license_events_candidate ON template_license_events(candidate_id, created_at);

CREATE TABLE template_source_checks (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL,
  checked_at INTEGER NOT NULL,
  method TEXT NOT NULL,
  status TEXT NOT NULL,
  http_status INTEGER,
  detail TEXT,
  FOREIGN KEY(source_id) REFERENCES template_sources(id)
);
CREATE INDEX template_source_checks_source ON template_source_checks(source_id, checked_at);
