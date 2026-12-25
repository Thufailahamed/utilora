-- Utilora Watch — Cloudflare D1 (SQLite) Initial Schema
-- Designed for 1,000,000+ titles with covering indexes and FTS5 full-text search

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS titles (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  media_type TEXT NOT NULL CHECK (media_type IN ('movie', 'tv', 'miniseries', 'anime', 'documentary', 'animated', 'short', 'special')),
  title TEXT NOT NULL,
  original_title TEXT NOT NULL,
  localized_titles_json TEXT NOT NULL DEFAULT '{}',
  alternative_titles_json TEXT NOT NULL DEFAULT '[]',
  tagline TEXT,
  synopsis TEXT,
  release_date TEXT,
  release_year INTEGER,
  original_language TEXT NOT NULL DEFAULT 'en',
  production_countries_json TEXT NOT NULL DEFAULT '[]',
  runtime_minutes INTEGER,
  poster_path TEXT,
  backdrop_path TEXT,
  certification TEXT,
  ratings_json TEXT NOT NULL DEFAULT '[]',
  vote_average REAL NOT NULL DEFAULT 0,
  vote_count INTEGER NOT NULL DEFAULT 0,
  popularity_score REAL NOT NULL DEFAULT 0,
  budget INTEGER,
  revenue INTEGER,
  official_trailer_url TEXT,
  official_website TEXT,
  external_ids_json TEXT NOT NULL DEFAULT '{}',
  series_status TEXT CHECK (series_status IN ('returning', 'ended', 'canceled', 'in_production', 'planned', NULL)),
  network TEXT,
  total_seasons INTEGER,
  total_episodes INTEGER,
  is_award_winner INTEGER NOT NULL DEFAULT 0,
  is_hidden_gem INTEGER NOT NULL DEFAULT 0,
  is_featured INTEGER NOT NULL DEFAULT 0,
  provenance_source TEXT NOT NULL DEFAULT 'dev_fixture',
  provenance_external_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_titles_media_pop ON titles(media_type, popularity_score DESC, id);
CREATE INDEX IF NOT EXISTS idx_titles_year_rating ON titles(release_year DESC, vote_average DESC);
CREATE INDEX IF NOT EXISTS idx_titles_release_date ON titles(release_date DESC);
CREATE INDEX IF NOT EXISTS idx_titles_lang ON titles(original_language, popularity_score DESC);
CREATE INDEX IF NOT EXISTS idx_titles_featured ON titles(is_featured, popularity_score DESC);
CREATE INDEX IF NOT EXISTS idx_titles_provenance ON titles(provenance_source, provenance_external_id);

-- FTS5 virtual table for sub-50ms universal search
CREATE VIRTUAL TABLE IF NOT EXISTS titles_fts USING fts5(
  title_id UNINDEXED,
  title,
  original_title,
  tagline,
  synopsis,
  content='titles',
  content_rowid='rowid'
);

CREATE TRIGGER IF NOT EXISTS titles_ai AFTER INSERT ON titles BEGIN
  INSERT INTO titles_fts(rowid, title_id, title, original_title, tagline, synopsis)
  VALUES (new.rowid, new.id, new.title, new.original_title, COALESCE(new.tagline, ''), COALESCE(new.synopsis, ''));
END;

CREATE TRIGGER IF NOT EXISTS titles_ad AFTER DELETE ON titles BEGIN
  INSERT INTO titles_fts(titles_fts, rowid, title_id, title, original_title, tagline, synopsis)
  VALUES ('delete', old.rowid, old.id, old.title, old.original_title, COALESCE(old.tagline, ''), COALESCE(old.synopsis, ''));
END;

CREATE TRIGGER IF NOT EXISTS titles_au AFTER UPDATE ON titles BEGIN
  INSERT INTO titles_fts(titles_fts, rowid, title_id, title, original_title, tagline, synopsis)
  VALUES ('delete', old.rowid, old.id, old.title, old.original_title, COALESCE(old.tagline, ''), COALESCE(old.synopsis, ''));
  INSERT INTO titles_fts(rowid, title_id, title, original_title, tagline, synopsis)
  VALUES (new.rowid, new.id, new.title, new.original_title, COALESCE(new.tagline, ''), COALESCE(new.synopsis, ''));
END;

CREATE TABLE IF NOT EXISTS genres (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS title_genres (
  title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  genre_id TEXT NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
  PRIMARY KEY (title_id, genre_id)
);
CREATE INDEX IF NOT EXISTS idx_title_genres_genre ON title_genres(genre_id, title_id);

CREATE TABLE IF NOT EXISTS keywords (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS title_keywords (
  title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  keyword_id TEXT NOT NULL REFERENCES keywords(id) ON DELETE CASCADE,
  PRIMARY KEY (title_id, keyword_id)
);

CREATE TABLE IF NOT EXISTS moods (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS title_moods (
  title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  mood_id TEXT NOT NULL REFERENCES moods(id) ON DELETE CASCADE,
  weight REAL NOT NULL DEFAULT 1.0,
  PRIMARY KEY (title_id, mood_id)
);
CREATE INDEX IF NOT EXISTS idx_title_moods_mood ON title_moods(mood_id, weight DESC);

CREATE TABLE IF NOT EXISTS people (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  biography TEXT,
  profile_path TEXT,
  birth_date TEXT,
  known_for_department TEXT,
  popularity_score REAL NOT NULL DEFAULT 0,
  awards_json TEXT NOT NULL DEFAULT '[]',
  external_ids_json TEXT NOT NULL DEFAULT '{}',
  provenance_source TEXT NOT NULL DEFAULT 'dev_fixture',
  last_updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_people_pop ON people(popularity_score DESC);

CREATE TABLE IF NOT EXISTS credits (
  id TEXT PRIMARY KEY,
  title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  role_type TEXT NOT NULL CHECK (role_type IN ('cast', 'director', 'writer', 'producer', 'composer', 'crew')),
  character_name TEXT,
  job_title TEXT,
  billing_order INTEGER NOT NULL DEFAULT 999
);
CREATE INDEX IF NOT EXISTS idx_credits_title ON credits(title_id, role_type, billing_order);
CREATE INDEX IF NOT EXISTS idx_credits_person ON credits(person_id, role_type);

CREATE TABLE IF NOT EXISTS seasons (
  id TEXT PRIMARY KEY,
  title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  season_number INTEGER NOT NULL,
  name TEXT NOT NULL,
  overview TEXT,
  air_date TEXT,
  episode_count INTEGER NOT NULL DEFAULT 0,
  poster_path TEXT,
  UNIQUE (title_id, season_number)
);

CREATE TABLE IF NOT EXISTS episodes (
  id TEXT PRIMARY KEY,
  season_id TEXT NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  season_number INTEGER NOT NULL,
  episode_number INTEGER NOT NULL,
  name TEXT NOT NULL,
  overview TEXT,
  air_date TEXT,
  runtime_minutes INTEGER,
  still_path TEXT,
  vote_average REAL DEFAULT 0,
  UNIQUE (title_id, season_number, episode_number)
);
CREATE INDEX IF NOT EXISTS idx_episodes_air_date ON episodes(air_date);

CREATE TABLE IF NOT EXISTS streaming_providers (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  logo_path TEXT,
  homepage_url TEXT,
  display_priority INTEGER NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS streaming_availability (
  id TEXT PRIMARY KEY,
  title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  country_code TEXT NOT NULL,
  provider_id TEXT NOT NULL REFERENCES streaming_providers(id) ON DELETE CASCADE,
  monetization_type TEXT NOT NULL CHECK (monetization_type IN ('subscription', 'free_with_ads', 'free', 'rent', 'buy')),
  deep_link TEXT NOT NULL,
  is_affiliate INTEGER NOT NULL DEFAULT 0,
  provenance_source TEXT NOT NULL DEFAULT 'dev_fixture',
  verified_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (title_id, country_code, provider_id, monetization_type)
);
CREATE INDEX IF NOT EXISTS idx_avail_lookup ON streaming_availability(title_id, country_code);
CREATE INDEX IF NOT EXISTS idx_avail_provider_country ON streaming_availability(provider_id, country_code, title_id);

CREATE TABLE IF NOT EXISTS collections (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  collection_type TEXT NOT NULL CHECK (collection_type IN ('editorial', 'dynamic')),
  rule_json TEXT,
  cover_path TEXT,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'review', 'published')),
  display_order INTEGER NOT NULL DEFAULT 100,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS collection_items (
  collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  editorial_note TEXT,
  PRIMARY KEY (collection_id, title_id)
);

CREATE TABLE IF NOT EXISTS franchises (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS franchise_items (
  franchise_id TEXT NOT NULL REFERENCES franchises(id) ON DELETE CASCADE,
  title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  release_order INTEGER NOT NULL,
  chronological_order INTEGER NOT NULL,
  notes TEXT,
  PRIMARY KEY (franchise_id, title_id)
);

-- Shared Utilora User & Auth Tables
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')),
  avatar_url TEXT,
  preferred_country TEXT NOT NULL DEFAULT 'US',
  preferred_language TEXT NOT NULL DEFAULT 'en',
  is_public_profile INTEGER NOT NULL DEFAULT 1,
  is_ad_free INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS watchlists (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  is_system INTEGER NOT NULL DEFAULT 0,
  is_public INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, slug)
);

CREATE TABLE IF NOT EXISTS watchlist_items (
  id TEXT PRIMARY KEY,
  watchlist_id TEXT NOT NULL REFERENCES watchlists(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'want_to_watch' CHECK (status IN ('want_to_watch', 'watching', 'completed', 'favorites', 'on_hold', 'dropped')),
  personal_rating REAL,
  personal_notes TEXT,
  watched_at TEXT,
  rewatch_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (watchlist_id, title_id)
);
CREATE INDEX IF NOT EXISTS idx_watchlist_user ON watchlist_items(user_id, status, updated_at DESC);

CREATE TABLE IF NOT EXISTS episode_progress (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  episode_id TEXT NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
  watched_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, episode_id)
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating REAL NOT NULL CHECK (rating >= 0.5 AND rating <= 10),
  headline TEXT,
  body TEXT NOT NULL,
  contains_spoilers INTEGER NOT NULL DEFAULT 0,
  likes_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'flagged', 'removed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_reviews_title ON reviews(title_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS review_likes (
  review_id TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (review_id, user_id)
);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  reporter_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('review', 'title', 'user')),
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS celebrity_follows (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, person_id)
);

CREATE TABLE IF NOT EXISTS release_notifications (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  opted_in INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, title_id)
);

CREATE TABLE IF NOT EXISTS ingestion_jobs (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('bulk', 'incremental', 'refresh', 'dry_run')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'paused', 'completed', 'failed')),
  checkpoint_cursor TEXT,
  processed_count INTEGER NOT NULL DEFAULT 0,
  created_count INTEGER NOT NULL DEFAULT 0,
  updated_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  finished_at TEXT
);

CREATE TABLE IF NOT EXISTS ingestion_audit_logs (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES ingestion_jobs(id) ON DELETE CASCADE,
  level TEXT NOT NULL CHECK (level IN ('info', 'warn', 'error')),
  external_id TEXT,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ad_placements (
  id TEXT PRIMARY KEY,
  slot_key TEXT NOT NULL UNIQUE,
  page_type TEXT NOT NULL,
  format TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'adsense',
  enabled INTEGER NOT NULL DEFAULT 0,
  min_height_px INTEGER NOT NULL DEFAULT 90,
  region_allowlist_json TEXT NOT NULL DEFAULT '["*"]'
);
