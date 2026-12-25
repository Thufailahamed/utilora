CREATE TABLE discover_requests (
 id TEXT PRIMARY KEY, url TEXT NOT NULL, kind TEXT NOT NULL, note TEXT NOT NULL, created INTEGER NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected'))
);
CREATE UNIQUE INDEX discover_pending ON discover_requests(url, kind) WHERE status='pending';
CREATE INDEX discover_latest ON discover_requests(status,created DESC);
CREATE TABLE discover_engagement (
 day INTEGER NOT NULL, slug TEXT NOT NULL, saves INTEGER NOT NULL DEFAULT 0, visits INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(day,slug)
);
CREATE TABLE discover_decisions (
 slug TEXT PRIMARY KEY, status TEXT NOT NULL CHECK(status IN ('hold','approved')), updated INTEGER NOT NULL
);
CREATE TABLE discover_categories (name TEXT PRIMARY KEY);
CREATE TABLE discover_catalog (
 slug TEXT PRIMARY KEY, url TEXT NOT NULL UNIQUE, category TEXT NOT NULL REFERENCES discover_categories(name),
 verified TEXT NOT NULL, metadata TEXT NOT NULL CHECK(json_valid(metadata))
);
CREATE INDEX discover_catalog_category ON discover_catalog(category,verified);
CREATE TABLE discover_collections (id TEXT PRIMARY KEY, metadata TEXT NOT NULL CHECK(json_valid(metadata)));
