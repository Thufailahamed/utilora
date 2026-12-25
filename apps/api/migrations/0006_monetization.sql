CREATE TABLE monetization_settings (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0, 1)),
  environment TEXT NOT NULL DEFAULT 'production',
  auto_ads_enabled INTEGER NOT NULL DEFAULT 0,
  auto_ads_anchor INTEGER NOT NULL DEFAULT 0,
  auto_ads_vignette INTEGER NOT NULL DEFAULT 0,
  auto_ads_side_rail INTEGER NOT NULL DEFAULT 0,
  auto_ads_in_page INTEGER NOT NULL DEFAULT 0,
  auto_ads_multiplex INTEGER NOT NULL DEFAULT 0,
  auto_ads_ad_intents INTEGER NOT NULL DEFAULT 0,
  frequency_hint_seconds INTEGER,
  cmp_provider TEXT NOT NULL DEFAULT 'utilora',
  cmp_script_url TEXT,
  require_certified_cmp INTEGER NOT NULL DEFAULT 1,
  cf_analytics_token TEXT,
  first_party_analytics INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

CREATE TABLE ad_providers (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'pending',
  publisher_id TEXT,
  config_json TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL
);

CREATE TABLE ad_units (
  id TEXT PRIMARY KEY,
  placement_id TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  label TEXT NOT NULL,
  slot_id TEXT,
  format TEXT NOT NULL,
  layout_key TEXT,
  responsive INTEGER NOT NULL DEFAULT 1,
  enabled INTEGER NOT NULL DEFAULT 1,
  reserved_height_desktop INTEGER NOT NULL,
  reserved_height_mobile INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE ad_placements (
  id TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL,
  desktop_enabled INTEGER NOT NULL,
  tablet_enabled INTEGER NOT NULL,
  mobile_enabled INTEGER NOT NULL,
  min_viewport INTEGER NOT NULL,
  min_content_chars INTEGER NOT NULL,
  max_per_page INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE ad_page_rules (
  id TEXT PRIMARY KEY,
  pattern TEXT NOT NULL UNIQUE,
  mode TEXT NOT NULL DEFAULT 'exclude' CHECK(mode = 'exclude'),
  reason TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE ad_category_rules (
  category_id TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 1,
  max_placements INTEGER,
  allowed_placements_json TEXT,
  updated_at INTEGER NOT NULL
);

CREATE TABLE ad_device_rules (
  device TEXT PRIMARY KEY CHECK(device IN ('desktop', 'tablet', 'mobile')),
  enabled INTEGER NOT NULL,
  anchor_enabled INTEGER NOT NULL,
  sidebar_enabled INTEGER NOT NULL,
  max_placements INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE ad_experiments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('draft', 'running', 'paused', 'completed')),
  placement_id TEXT NOT NULL,
  traffic_percent INTEGER NOT NULL DEFAULT 100 CHECK(traffic_percent BETWEEN 0 AND 100),
  variants_json TEXT NOT NULL,
  metrics_json TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE monetization_config_history (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX monetization_history_created ON monetization_config_history(created_at);

CREATE TABLE analytics_daily (
  day TEXT NOT NULL,
  metric TEXT NOT NULL,
  dimension TEXT NOT NULL DEFAULT '',
  dimension_value TEXT NOT NULL DEFAULT '',
  value REAL NOT NULL DEFAULT 0,
  samples INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (day, metric, dimension, dimension_value)
);
CREATE INDEX analytics_daily_day ON analytics_daily(day);

CREATE TABLE analytics_visitors (
  day TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  first_seen_at INTEGER NOT NULL,
  PRIMARY KEY (day, visitor_hash)
);
CREATE INDEX analytics_visitors_hash ON analytics_visitors(visitor_hash);

CREATE TABLE monetization_revenue_cache (
  cache_key TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  fetched_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
