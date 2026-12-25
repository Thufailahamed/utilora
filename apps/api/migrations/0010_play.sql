CREATE TABLE play_players (
 id TEXT PRIMARY KEY, key_hash TEXT NOT NULL UNIQUE, nickname TEXT NOT NULL, public INTEGER NOT NULL DEFAULT 1,
 data TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(data)), created INTEGER NOT NULL, updated INTEGER NOT NULL
);
CREATE TABLE play_runs (
 id TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES play_players(id) ON DELETE CASCADE,
 slug TEXT NOT NULL, started INTEGER NOT NULL
);
CREATE INDEX play_runs_started ON play_runs(started);
CREATE TABLE play_scores (
 run_id TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES play_players(id) ON DELETE CASCADE,
 slug TEXT NOT NULL, score INTEGER NOT NULL, created INTEGER NOT NULL,
 flagged INTEGER NOT NULL DEFAULT 0, removed INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX play_scores_board ON play_scores(slug, removed, flagged, score DESC);
CREATE TABLE play_reports (
 id TEXT PRIMARY KEY, slug TEXT NOT NULL, reason TEXT NOT NULL, note TEXT NOT NULL,
 created INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','resolved','dismissed'))
);
CREATE INDEX play_reports_open ON play_reports(status, created DESC);
-- Daily totals only: no player, session or address is stored.
CREATE TABLE play_stats (
 day INTEGER NOT NULL, slug TEXT NOT NULL, device TEXT NOT NULL,
 starts INTEGER NOT NULL DEFAULT 0, completes INTEGER NOT NULL DEFAULT 0, failures INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(day, slug, device)
);
CREATE TABLE play_overrides (
 slug TEXT PRIMARY KEY, hidden INTEGER NOT NULL DEFAULT 0, featured INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL
);
CREATE TABLE play_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE play_candidates (
 repo TEXT PRIMARY KEY, license TEXT NOT NULL, stars INTEGER NOT NULL, commit_sha TEXT NOT NULL, report TEXT NOT NULL CHECK(json_valid(report)),
 status TEXT NOT NULL CHECK(status IN ('discovered','license_review','security_review','approved_for_build','building','build_failed','testing','manual_review','approved','published','archived','rejected')),
 updated INTEGER NOT NULL
);
CREATE INDEX play_candidates_status ON play_candidates(status, updated DESC);
