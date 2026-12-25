-- Utilora Deals. Members are the existing Utilora profiles (play_players).
-- Money is stored in minor units. NULL always means "not known", never "no".
CREATE TABLE deal_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE deal_types (id TEXT PRIMARY KEY, name TEXT NOT NULL, position INTEGER NOT NULL);
CREATE TABLE deal_countries (code TEXT PRIMARY KEY CHECK(length(code)=2), name TEXT NOT NULL, currency TEXT NOT NULL, position INTEGER NOT NULL);
CREATE TABLE deal_rates (currency TEXT PRIMARY KEY, per_usd REAL NOT NULL CHECK(per_usd>0), as_of TEXT NOT NULL, provider TEXT NOT NULL);
CREATE TABLE deal_categories (
 id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, parent_id TEXT REFERENCES deal_categories(id) ON DELETE SET NULL,
 description TEXT NOT NULL DEFAULT '', icon TEXT NOT NULL DEFAULT 'tag', tone TEXT NOT NULL DEFAULT '#242424',
 position INTEGER NOT NULL DEFAULT 0, enabled INTEGER NOT NULL DEFAULT 1, merged_into TEXT REFERENCES deal_categories(id)
);
CREATE TABLE deal_brands (id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, url TEXT);
CREATE TABLE deal_merchants (
 id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, url TEXT, domain TEXT, description TEXT NOT NULL DEFAULT '', mark TEXT,
 trust INTEGER NOT NULL DEFAULT 50 CHECK(trust BETWEEN 0 AND 100),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','review','blocked')),
 owner_id TEXT REFERENCES play_players(id) ON DELETE SET NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL
);
CREATE INDEX deal_merchants_domain ON deal_merchants(domain);
CREATE TABLE deal_sources (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, adapter TEXT NOT NULL, homepage TEXT NOT NULL, terms_url TEXT, attribution TEXT NOT NULL,
 permission TEXT NOT NULL CHECK(permission IN ('approved','needs_key','needs_approval','research','refused')), permission_note TEXT NOT NULL,
 trust INTEGER NOT NULL DEFAULT 50 CHECK(trust BETWEEN 0 AND 100), affiliate_allowed INTEGER NOT NULL DEFAULT 1,
 enabled INTEGER NOT NULL DEFAULT 0, every_minutes INTEGER NOT NULL DEFAULT 1440, ttl_hours INTEGER, max_pages INTEGER NOT NULL DEFAULT 1, pause_ms INTEGER NOT NULL DEFAULT 1000,
 config TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(config)), cursor TEXT, failures INTEGER NOT NULL DEFAULT 0, last_error TEXT,
 last_started INTEGER, last_success INTEGER, next_run INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX deal_sources_due ON deal_sources(enabled, next_run);
CREATE TABLE deal_products (
 id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, brand_id TEXT REFERENCES deal_brands(id), category_id TEXT REFERENCES deal_categories(id),
 image_url TEXT, image_rights TEXT, external_ref TEXT UNIQUE, created INTEGER NOT NULL, updated INTEGER NOT NULL
);
CREATE TABLE deals (
 id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, summary TEXT NOT NULL, body TEXT NOT NULL DEFAULT '',
 merchant_id TEXT NOT NULL REFERENCES deal_merchants(id), brand_id TEXT REFERENCES deal_brands(id), category_id TEXT NOT NULL REFERENCES deal_categories(id),
 product_id TEXT REFERENCES deal_products(id) ON DELETE SET NULL, type TEXT NOT NULL REFERENCES deal_types(id),
 image_url TEXT, image_rights TEXT, original_minor INTEGER CHECK(original_minor>=0), price_minor INTEGER CHECK(price_minor>=0), currency TEXT,
 price_usd REAL, discount_pct REAL CHECK(discount_pct BETWEEN 0 AND 100), discount_minor INTEGER, price_evidence TEXT,
 url TEXT NOT NULL, source_url TEXT, source_id TEXT NOT NULL REFERENCES deal_sources(id), external_id TEXT NOT NULL, fingerprint TEXT NOT NULL,
 availability TEXT NOT NULL DEFAULT 'unknown' CHECK(availability IN ('global','countries','unknown')),
 starts INTEGER, expires INTEGER, discovered INTEGER NOT NULL, updated INTEGER NOT NULL, last_seen INTEGER NOT NULL, last_verified INTEGER,
 verification TEXT NOT NULL DEFAULT 'pending' CHECK(verification IN ('merchant_confirmed','source_checked','community_confirmed','pending','reported_invalid','expired','rejected')),
 state TEXT NOT NULL DEFAULT 'review' CHECK(state IN ('review','published','expired','rejected','disabled')), state_reason TEXT,
 is_free INTEGER NOT NULL DEFAULT 0, permanent INTEGER, card_required INTEGER, subscription_required INTEGER, auto_renews INTEGER,
 student INTEGER NOT NULL DEFAULT 0, startup INTEGER NOT NULL DEFAULT 0,
 eligibility TEXT, subscription_note TEXT, shipping TEXT, redemption TEXT, terms TEXT, seo_title TEXT, seo_description TEXT,
 score REAL NOT NULL DEFAULT 0, trend REAL NOT NULL DEFAULT 0, popularity REAL NOT NULL DEFAULT 0, best_offer INTEGER NOT NULL DEFAULT 1, featured INTEGER NOT NULL DEFAULT 0,
 votes_up INTEGER NOT NULL DEFAULT 0, votes_down INTEGER NOT NULL DEFAULT 0, clicks INTEGER NOT NULL DEFAULT 0, saves INTEGER NOT NULL DEFAULT 0, locked INTEGER NOT NULL DEFAULT 0,
 UNIQUE(source_id, external_id)
);
CREATE INDEX deals_trend ON deals(state, best_offer, trend DESC);
CREATE INDEX deals_new ON deals(state, best_offer, discovered DESC);
CREATE INDEX deals_expiry ON deals(state, expires);
CREATE INDEX deals_category ON deals(category_id, state, best_offer, trend DESC);
CREATE INDEX deals_merchant ON deals(merchant_id, state, trend DESC);
CREATE INDEX deals_place ON deals(merchant_id, state, score, id);
CREATE INDEX deals_type ON deals(type, state, trend DESC);
CREATE INDEX deals_free ON deals(state, is_free, trend DESC);
CREATE INDEX deals_price ON deals(state, best_offer, (price_usd IS NULL), price_usd, id);
CREATE INDEX deals_discount ON deals(state, best_offer, (discount_pct IS NULL), discount_pct DESC, id);
CREATE INDEX deals_student ON deals(state, best_offer, score DESC) WHERE student=1;
CREATE INDEX deals_startup ON deals(state, best_offer, score DESC) WHERE startup=1;
CREATE INDEX deals_score ON deals(state, best_offer, score DESC);
CREATE INDEX deals_saved ON deals(state, best_offer, saves DESC);
CREATE INDEX deals_product ON deals(product_id, state, price_usd);
CREATE INDEX deals_fingerprint ON deals(fingerprint);
CREATE INDEX deals_seen ON deals(source_id, state, last_seen);
CREATE TABLE deal_category_map (deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE, category_id TEXT NOT NULL REFERENCES deal_categories(id) ON DELETE CASCADE, PRIMARY KEY(category_id, deal_id)) WITHOUT ROWID;
CREATE INDEX deal_category_map_deal ON deal_category_map(deal_id);
CREATE TABLE deal_tags (deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE, tag TEXT NOT NULL, PRIMARY KEY(tag, deal_id)) WITHOUT ROWID;
CREATE INDEX deal_tags_deal ON deal_tags(deal_id);
CREATE TABLE deal_country_map (deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE, country TEXT NOT NULL REFERENCES deal_countries(code), excluded INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(country, deal_id)) WITHOUT ROWID;
CREATE INDEX deal_country_map_deal ON deal_country_map(deal_id);
CREATE TABLE deal_aliases (source_id TEXT NOT NULL, external_id TEXT NOT NULL, deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE, reason TEXT NOT NULL, PRIMARY KEY(source_id, external_id)) WITHOUT ROWID;
CREATE TABLE deal_coupons (
 id TEXT PRIMARY KEY, deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE, code TEXT NOT NULL, note TEXT,
 working INTEGER NOT NULL DEFAULT 0, broken INTEGER NOT NULL DEFAULT 0, last_reported INTEGER, UNIQUE(deal_id, code)
);
CREATE TABLE deal_offers (
 product_id TEXT NOT NULL REFERENCES deal_products(id) ON DELETE CASCADE, merchant_id TEXT NOT NULL REFERENCES deal_merchants(id), deal_id TEXT REFERENCES deals(id) ON DELETE SET NULL,
 price_minor INTEGER NOT NULL, original_minor INTEGER, currency TEXT NOT NULL, url TEXT NOT NULL, source_id TEXT NOT NULL REFERENCES deal_sources(id), last_seen INTEGER NOT NULL,
 PRIMARY KEY(product_id, merchant_id, currency)
) WITHOUT ROWID;
-- One observation per product, merchant and day. kind='reported_low' is a low that the source reported, not one we saw.
CREATE TABLE deal_prices (
 product_id TEXT NOT NULL REFERENCES deal_products(id) ON DELETE CASCADE, merchant_id TEXT NOT NULL DEFAULT '', currency TEXT NOT NULL, day INTEGER NOT NULL,
 kind TEXT NOT NULL DEFAULT 'observed' CHECK(kind IN ('observed','reported_low')), price_minor INTEGER NOT NULL, source_id TEXT NOT NULL,
 PRIMARY KEY(product_id, kind, currency, merchant_id, day)
) WITHOUT ROWID;
CREATE TABLE deal_jobs (
 id TEXT PRIMARY KEY, source_id TEXT NOT NULL REFERENCES deal_sources(id), trigger TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('queued','running','done','failed','cancelled')),
 cursor TEXT, page INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0, fetched INTEGER NOT NULL DEFAULT 0, created_count INTEGER NOT NULL DEFAULT 0, updated_count INTEGER NOT NULL DEFAULT 0,
 duplicate_count INTEGER NOT NULL DEFAULT 0, review_count INTEGER NOT NULL DEFAULT 0, rejected_count INTEGER NOT NULL DEFAULT 0, error TEXT, created INTEGER NOT NULL, finished INTEGER
);
CREATE INDEX deal_jobs_latest ON deal_jobs(created DESC);
CREATE INDEX deal_jobs_state ON deal_jobs(state, created);
-- Only records that were not simply stored are kept, so the log stays small.
CREATE TABLE deal_records (id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES deal_jobs(id) ON DELETE CASCADE, external_id TEXT NOT NULL, outcome TEXT NOT NULL, detail TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX deal_records_job ON deal_records(job_id);
CREATE TABLE deal_verifications (id TEXT PRIMARY KEY, deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE, method TEXT NOT NULL, outcome TEXT NOT NULL, evidence TEXT NOT NULL, url TEXT, actor TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX deal_verifications_deal ON deal_verifications(deal_id, created DESC);
CREATE TABLE deal_reports (
 id TEXT PRIMARY KEY, deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE, member_id TEXT REFERENCES play_players(id) ON DELETE SET NULL, reporter TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(reason IN ('expired','coupon_invalid','price_wrong','duplicate','scam','country','rights','other')), note TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','resolved','dismissed')), created INTEGER NOT NULL, UNIQUE(deal_id, reporter, reason)
);
CREATE INDEX deal_reports_open ON deal_reports(status, created DESC);
CREATE TABLE deal_votes (deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE, member_id TEXT NOT NULL REFERENCES play_players(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK(kind IN ('vote','coupon')), value INTEGER NOT NULL CHECK(value IN (-1,1)), created INTEGER NOT NULL, PRIMARY KEY(deal_id, member_id, kind)) WITHOUT ROWID;
CREATE INDEX deal_votes_member ON deal_votes(member_id, created DESC);
CREATE TABLE deal_comments (
 id TEXT PRIMARY KEY, deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE, member_id TEXT NOT NULL REFERENCES play_players(id) ON DELETE CASCADE, text TEXT NOT NULL,
 helpful INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','published','rejected')), created INTEGER NOT NULL
);
CREATE INDEX deal_comments_deal ON deal_comments(deal_id, status, created DESC);
CREATE INDEX deal_comments_queue ON deal_comments(status, created);
CREATE TABLE deal_helpful (comment_id TEXT NOT NULL REFERENCES deal_comments(id) ON DELETE CASCADE, member_id TEXT NOT NULL REFERENCES play_players(id) ON DELETE CASCADE, PRIMARY KEY(comment_id, member_id)) WITHOUT ROWID;
CREATE TABLE deal_submissions (
 id TEXT PRIMARY KEY, member_id TEXT REFERENCES play_players(id) ON DELETE SET NULL, merchant_id TEXT REFERENCES deal_merchants(id), kind TEXT NOT NULL CHECK(kind IN ('community','merchant')),
 payload TEXT NOT NULL CHECK(json_valid(payload)), url TEXT NOT NULL, flags TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 decision TEXT, deal_id TEXT REFERENCES deals(id) ON DELETE SET NULL, created INTEGER NOT NULL
);
CREATE INDEX deal_submissions_queue ON deal_submissions(status, created);
CREATE INDEX deal_submissions_member ON deal_submissions(member_id, created DESC);
CREATE UNIQUE INDEX deal_submissions_url ON deal_submissions(url) WHERE status='pending';
CREATE TABLE deal_members (
 member_id TEXT PRIMARY KEY REFERENCES play_players(id) ON DELETE CASCADE, country TEXT REFERENCES deal_countries(code), frequency TEXT NOT NULL DEFAULT 'daily' CHECK(frequency IN ('instant','daily','weekly','off')),
 max_per_day INTEGER NOT NULL DEFAULT 10 CHECK(max_per_day BETWEEN 1 AND 50), keep_history INTEGER NOT NULL DEFAULT 1, email TEXT, email_confirmed INTEGER, email_token TEXT, email_sent INTEGER,
 reputation INTEGER NOT NULL DEFAULT 0, role TEXT CHECK(role IN ('administrator','editor','moderator')), suspended INTEGER NOT NULL DEFAULT 0, last_digest INTEGER, created INTEGER NOT NULL
);
CREATE TABLE deal_saves (member_id TEXT NOT NULL REFERENCES play_players(id) ON DELETE CASCADE, deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE, created INTEGER NOT NULL, PRIMARY KEY(member_id, deal_id)) WITHOUT ROWID;
CREATE INDEX deal_saves_deal ON deal_saves(deal_id);
CREATE TABLE deal_views (member_id TEXT NOT NULL REFERENCES play_players(id) ON DELETE CASCADE, deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE, seen INTEGER NOT NULL, PRIMARY KEY(member_id, deal_id)) WITHOUT ROWID;
CREATE TABLE deal_follows (member_id TEXT NOT NULL REFERENCES play_players(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK(kind IN ('merchant','brand','category')), target TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(member_id, kind, target)) WITHOUT ROWID;
-- owner_id NULL: an editorial collection. Rules pick deals by query; items are hand-picked.
CREATE TABLE deal_collections (
 id TEXT PRIMARY KEY, slug TEXT UNIQUE, owner_id TEXT REFERENCES play_players(id) ON DELETE CASCADE, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', intro TEXT NOT NULL DEFAULT '',
 rules TEXT CHECK(rules IS NULL OR json_valid(rules)), published INTEGER NOT NULL DEFAULT 0, position INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL
);
CREATE INDEX deal_collections_owner ON deal_collections(owner_id);
CREATE TABLE deal_collection_items (collection_id TEXT NOT NULL REFERENCES deal_collections(id) ON DELETE CASCADE, deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE, position INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(collection_id, deal_id)) WITHOUT ROWID;
CREATE TABLE deal_alerts (
 id TEXT PRIMARY KEY, member_id TEXT NOT NULL REFERENCES play_players(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK(kind IN ('keyword','merchant','brand','category','product','free','software','price_drop','target_price','saved_expiring')),
 target TEXT NOT NULL DEFAULT '', target_minor INTEGER, currency TEXT, active INTEGER NOT NULL DEFAULT 1, last_checked INTEGER NOT NULL, created INTEGER NOT NULL
);
CREATE INDEX deal_alerts_member ON deal_alerts(member_id);
CREATE INDEX deal_alerts_due ON deal_alerts(active, last_checked);
CREATE TABLE deal_notifications (
 id TEXT PRIMARY KEY, member_id TEXT NOT NULL REFERENCES play_players(id) ON DELETE CASCADE, dedupe TEXT NOT NULL, title TEXT NOT NULL, deal_id TEXT REFERENCES deals(id) ON DELETE CASCADE,
 read INTEGER NOT NULL DEFAULT 0, emailed INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, UNIQUE(member_id, dedupe)
);
CREATE INDEX deal_notifications_member ON deal_notifications(member_id, created DESC);
CREATE TABLE deal_newsletter (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, token TEXT NOT NULL UNIQUE, frequency TEXT NOT NULL CHECK(frequency IN ('daily','weekly')), confirmed INTEGER, last_sent INTEGER, created INTEGER NOT NULL);
CREATE TABLE deal_networks (id TEXT PRIMARY KEY, name TEXT NOT NULL, homepage TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'not_configured' CHECK(status IN ('not_configured','applied','active','disabled')), publisher_id TEXT, template TEXT, click_param TEXT, note TEXT NOT NULL DEFAULT '');
CREATE TABLE deal_programs (
 id TEXT PRIMARY KEY, network_id TEXT NOT NULL REFERENCES deal_networks(id), merchant_id TEXT NOT NULL REFERENCES deal_merchants(id), advertiser_id TEXT, country TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','disabled')), commission TEXT, created INTEGER NOT NULL, UNIQUE(network_id, merchant_id, country)
);
CREATE TABLE deal_affiliate_links (deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE, country TEXT NOT NULL DEFAULT '', program_id TEXT NOT NULL REFERENCES deal_programs(id) ON DELETE CASCADE, url TEXT NOT NULL, checked INTEGER, ok INTEGER, PRIMARY KEY(deal_id, country)) WITHOUT ROWID;
-- No address, user agent or member is stored with a click.
CREATE TABLE deal_clicks (id TEXT PRIMARY KEY, deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE, merchant_id TEXT NOT NULL, program_id TEXT, campaign_id TEXT, placement TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL);
CREATE INDEX deal_clicks_created ON deal_clicks(created);
CREATE INDEX deal_clicks_merchant ON deal_clicks(merchant_id, created);
CREATE INDEX deal_clicks_deal ON deal_clicks(deal_id, created);
CREATE TABLE deal_conversions (id TEXT PRIMARY KEY, network_id TEXT NOT NULL REFERENCES deal_networks(id), external_id TEXT NOT NULL, click_id TEXT, sale_minor INTEGER, commission_minor INTEGER, currency TEXT, status TEXT NOT NULL, created INTEGER NOT NULL, UNIQUE(network_id, external_id));
CREATE TABLE deal_campaigns (
 id TEXT PRIMARY KEY, merchant_id TEXT NOT NULL REFERENCES deal_merchants(id), deal_id TEXT REFERENCES deals(id) ON DELETE CASCADE, placement TEXT NOT NULL CHECK(placement IN ('home','listing','category','search','merchant','collection')),
 target TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','active','paused','ended','rejected')), starts INTEGER, ends INTEGER, note TEXT NOT NULL DEFAULT '', clicks INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL
);
CREATE INDEX deal_campaigns_live ON deal_campaigns(status, placement);
CREATE TABLE deal_claims (id TEXT PRIMARY KEY, merchant_id TEXT NOT NULL REFERENCES deal_merchants(id), member_id TEXT NOT NULL REFERENCES play_players(id) ON DELETE CASCADE, token TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', proof TEXT, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')), created INTEGER NOT NULL, UNIQUE(merchant_id, member_id));
CREATE TABLE deal_images (id TEXT PRIMARY KEY, merchant_id TEXT NOT NULL REFERENCES deal_merchants(id), r2_key TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, rights TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')), created INTEGER NOT NULL);
CREATE TABLE deal_sections (id TEXT PRIMARY KEY, title TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', layout TEXT NOT NULL CHECK(layout IN ('feature','grid','rail','list','stores','collections')), query TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(query)), href TEXT, size INTEGER NOT NULL DEFAULT 8, position INTEGER NOT NULL, enabled INTEGER NOT NULL DEFAULT 1);
-- Day totals of searches; a term is only shown once several searches used it.
CREATE TABLE deal_searches (day INTEGER NOT NULL, term TEXT NOT NULL, hits INTEGER NOT NULL DEFAULT 1, results INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day, term)) WITHOUT ROWID;
CREATE TABLE deal_terms (term TEXT PRIMARY KEY, uses INTEGER NOT NULL DEFAULT 1) WITHOUT ROWID;
CREATE VIRTUAL TABLE deal_search USING fts5(deal_id UNINDEXED, title, merchant, tags, body, tokenize='porter unicode61 remove_diacritics 2', prefix='2 3');
