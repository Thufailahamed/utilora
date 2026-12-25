-- Utilora Tech. The catalogue itself ships as static files; this holds only
-- what people and staff add. Members are the existing profiles (play_players).
-- Countries and exchange rates are shared with Deals. Money is in minor units.
CREATE TABLE tech_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL CHECK(json_valid(value)));
INSERT INTO tech_settings VALUES
 ('home','["categories","latest","compare","benchmarks","builder","ai","tools","guides","recent","glossary","newsletter"]'),
 ('flags','{"community":false,"affiliate":false}');
-- A merchant is used only when staff recorded that it allows its prices to be shown.
CREATE TABLE tech_merchants (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL,
 permission TEXT NOT NULL DEFAULT 'needs_approval' CHECK(permission IN ('approved','needs_key','needs_approval','refused')),
 permission_note TEXT NOT NULL, affiliate INTEGER NOT NULL DEFAULT 0, enabled INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL
);
CREATE TABLE tech_offers (
 id TEXT PRIMARY KEY, product TEXT NOT NULL, category TEXT NOT NULL, merchant_id TEXT NOT NULL REFERENCES tech_merchants(id) ON DELETE CASCADE,
 country TEXT NOT NULL CHECK(length(country)=2), currency TEXT NOT NULL CHECK(length(currency)=3),
 price_minor INTEGER NOT NULL CHECK(price_minor>0), shipping_minor INTEGER CHECK(shipping_minor>=0),
 condition TEXT NOT NULL DEFAULT 'new' CHECK(condition IN ('new','refurbished','used')),
 stock TEXT NOT NULL DEFAULT 'unknown' CHECK(stock IN ('in','out','unknown')),
 url TEXT NOT NULL, coupon TEXT, checked INTEGER NOT NULL, expires INTEGER NOT NULL,
 UNIQUE(product, merchant_id, country, condition)
);
CREATE INDEX tech_offers_expiry ON tech_offers(expires);
CREATE INDEX tech_offers_browse ON tech_offers(country, category, price_minor);
-- One lowest price per product, country, condition and day.
CREATE TABLE tech_prices (
 product TEXT NOT NULL, country TEXT NOT NULL, condition TEXT NOT NULL, day INTEGER NOT NULL,
 price_minor INTEGER NOT NULL CHECK(price_minor>0), currency TEXT NOT NULL, merchant_id TEXT,
 PRIMARY KEY(product, country, condition, day)
) WITHOUT ROWID;
CREATE TABLE tech_alerts (
 id TEXT PRIMARY KEY, member_id TEXT NOT NULL REFERENCES play_players(id) ON DELETE CASCADE,
 product TEXT NOT NULL, name TEXT NOT NULL, country TEXT NOT NULL CHECK(length(country)=2), currency TEXT NOT NULL CHECK(length(currency)=3),
 target_minor INTEGER NOT NULL CHECK(target_minor>0), created INTEGER NOT NULL, fired INTEGER, fired_minor INTEGER, emailed INTEGER,
 UNIQUE(member_id, product, country)
);
CREATE INDEX tech_alerts_open ON tech_alerts(fired, product, country);
CREATE TABLE tech_library (
 member_id TEXT NOT NULL REFERENCES play_players(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('saved','device','search','comparison')), ref TEXT NOT NULL, name TEXT NOT NULL,
 note TEXT NOT NULL DEFAULT '', bought TEXT, warranty TEXT, created INTEGER NOT NULL,
 PRIMARY KEY(member_id, kind, ref)
) WITHOUT ROWID;
CREATE TABLE tech_builds (
 id TEXT PRIMARY KEY, member_id TEXT REFERENCES play_players(id) ON DELETE CASCADE, title TEXT NOT NULL,
 parts TEXT NOT NULL CHECK(json_valid(parts)), created INTEGER NOT NULL
);
CREATE INDEX tech_builds_member ON tech_builds(member_id, created);
CREATE TABLE tech_corrections (
 id TEXT PRIMARY KEY, product TEXT NOT NULL, field TEXT NOT NULL, value TEXT NOT NULL, source_url TEXT, note TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected')), member_id TEXT REFERENCES play_players(id) ON DELETE SET NULL,
 created INTEGER NOT NULL, reviewed INTEGER
);
CREATE INDEX tech_corrections_queue ON tech_corrections(status, created);
-- Accepted corrections shown on the product page until the next catalogue build.
CREATE TABLE tech_overrides (
 product TEXT NOT NULL, field TEXT NOT NULL, value TEXT NOT NULL CHECK(json_valid(value)), source_url TEXT NOT NULL,
 actor TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(product, field)
) WITHOUT ROWID;
CREATE TABLE tech_posts (
 id TEXT PRIMARY KEY, product TEXT NOT NULL, member_id TEXT NOT NULL REFERENCES play_players(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('review','question','answer')), parent_id TEXT REFERENCES tech_posts(id) ON DELETE CASCADE,
 rating INTEGER CHECK(rating BETWEEN 1 AND 5), body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','published','rejected')), created INTEGER NOT NULL
);
CREATE INDEX tech_posts_product ON tech_posts(product, status, created);
CREATE INDEX tech_posts_queue ON tech_posts(status, created);
-- Daily totals only: no visitor, address or session is recorded.
CREATE TABLE tech_counts (day INTEGER NOT NULL, kind TEXT NOT NULL, target TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 1, PRIMARY KEY(day, kind, target)) WITHOUT ROWID;
CREATE TABLE tech_imports (id TEXT PRIMARY KEY, actor TEXT NOT NULL, merchant_id TEXT NOT NULL, received INTEGER NOT NULL, accepted INTEGER NOT NULL, problems TEXT NOT NULL DEFAULT '[]', created INTEGER NOT NULL);
