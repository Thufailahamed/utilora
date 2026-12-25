CREATE TABLE os_repositories (
 id INTEGER PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE, metadata TEXT NOT NULL,
 stars INTEGER NOT NULL, refreshed INTEGER NOT NULL, due INTEGER NOT NULL,
 status TEXT NOT NULL DEFAULT 'review' CHECK(status IN ('review','published','hidden')),
 etag TEXT, stale INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX os_name ON os_repositories(name);
CREATE INDEX os_due ON os_repositories(status,due);
CREATE INDEX os_popular ON os_repositories(status,stars DESC);
CREATE TABLE os_categories (repo INTEGER NOT NULL, topic TEXT NOT NULL, PRIMARY KEY(topic,repo));
CREATE TABLE os_snapshots (repo INTEGER NOT NULL, day INTEGER NOT NULL, at INTEGER NOT NULL, stars INTEGER NOT NULL, forks INTEGER NOT NULL, PRIMARY KEY(repo,day));
CREATE INDEX os_retention ON os_snapshots(day);
CREATE TABLE os_guides (repo INTEGER NOT NULL, version INTEGER NOT NULL, sha TEXT NOT NULL, content TEXT NOT NULL, status TEXT NOT NULL, PRIMARY KEY(repo,version));
CREATE TABLE os_collections (name TEXT PRIMARY KEY, query TEXT NOT NULL);
CREATE TABLE os_jobs (id TEXT PRIMARY KEY, target TEXT NOT NULL, page INTEGER NOT NULL DEFAULT 1, attempts INTEGER NOT NULL DEFAULT 0, due INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'pending', last_http INTEGER, remaining INTEGER, calls INTEGER NOT NULL DEFAULT 0);
CREATE INDEX os_pending ON os_jobs(state,due);
