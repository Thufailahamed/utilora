# Utilora Watch — Phase 0: System Architecture & Scaling Design

> **Status**: Phase 0 Complete  
> **Workspace Observation**: `c:\Users\itsme\OneDrive\Desktop\utilora` was initialized as an empty workspace. Therefore, Utilora Watch is architected as a modular monorepo (`apps/web`, `apps/api`, `packages/db`, `packages/ui`, `packages/ingestion`) so it serves `/watch` cleanly while leaving the root Utilora ecosystem ready for additional apps, shared auth, and shared UI primitives.

---

## 1. High-Level Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                         Cloudflare Edge / CDN                           │
└───────────────┬─────────────────────────────────────┬───────────────────┘
                │                                     │
                ▼                                     ▼
┌───────────────────────────────┐     ┌───────────────────────────────────┐
│   apps/web (Next.js App)      │     │   apps/api (Hono on Workers)      │
│   - /watch (SSR / ISR)        │────▶│   - /api/watch/*                  │
│   - SEO, Sitemaps, JSON-LD    │     │   - /api/auth/* (Shared Utilora)  │
│   - Tailwind + Design System  │     │   - /api/admin/* (RBAC)           │
└───────────────┬───────────────┘     └─────┬─────────────┬───────────────┘
                │                           │             │
                │                           ▼             ▼
                │                   ┌──────────────┐ ┌────────────────────┐
                │                   │ Cloudflare D1│ │ Cloudflare KV      │
                │                   │ + FTS5       │ │ (Hot Cache / Edge) │
                │                   └──────────────┘ └────────────────────┘
                │                           ▲
                │                           │
                │                   ┌───────┴─────────────────────────────┐
                │                   │ Ingestion Worker (Queues + Cron)    │
                │                   │ - Provider Adapters (TMDB, TVmaze…) │
                │                   │ - Checkpoints, Retries, Audit Logs  │
                │                   └───────┬─────────────────────────────┘
                │                           │
                │                           ▼
                │                   ┌─────────────────────────────────────┐
                └──────────────────▶│ Cloudflare R2                       │
                                    │ - Permitted Static Assets & Exports │
                                    │ - Bulk Ingestion Checkpoints / Logs │
                                    └─────────────────────────────────────┘
```

---

## 2. Technology Stack & Cloudflare Compatibility

| Layer               | Technology                                               | Rationale                                                                                                                                       |
| :------------------ | :------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Frontend**        | Next.js (App Router), React 19, TypeScript, Tailwind CSS | Server-rendered indexable SEO pages, streaming SSR, zero-runtime CSS overhead, `@opennextjs/cloudflare` compatible.                             |
| **Shared UI**       | `packages/ui`                                            | Reusable cinematic components (poster cards, landscape cards, cast cards, rating badges, provider badges, hero carousel) usable across Utilora. |
| **Backend API**     | Hono on Cloudflare Workers (`apps/api`)                  | Ultra-low latency edge routing, TypeScript-first, Zod validation, rate limiting, and clean separation from Next.js UI.                          |
| **Relational DB**   | Cloudflare D1 (SQLite) + FTS5                            | Serverless SQL at the edge with zero idle cost; FTS5 virtual tables for sub-50ms full-text search across titles, original titles, and people.   |
| **Local Dev DB**    | `better-sqlite3` / D1 local SQLite                       | Allows full offline/local development, migrations, FTS5 queries, and automated testing without requiring live Cloudflare credentials.           |
| **Hot Cache**       | Cloudflare KV                                            | Caches homepage carousels, trending lists, genre counts, and provider availability lookups (respecting provider TTL rules).                     |
| **Object Storage**  | Cloudflare R2                                            | Stores bulk import snapshots, audit exports, and permitted static assets without egress fees.                                                   |
| **Background Jobs** | Cloudflare Queues + Cron Triggers                        | Asynchronous paginated ingestion, incremental syncs, and scheduled release-calendar updates with exponential backoff.                           |

---

## 3. Scaling to 1,000,000+ Entertainment Records on Cloudflare D1

Cloudflare D1's current per-database storage limit is **10 GB** (and Workers Paid allows multiple D1 databases if sharding is ever needed).

### Storage Budget Estimation (1,000,000 Titles)

- `titles` core row (~600 bytes avg): ~600 MB
- `title_genres`, `title_keywords`, `title_moods` (~8 rows/title × 40 bytes): ~320 MB
- `credits` (top 15 cast/crew per title × 64 bytes): ~960 MB
- `people` (~500,000 records × 400 bytes): ~200 MB
- `streaming_availability` (multi-region × provider × title): ~800 MB
- `episodes` (for ~150k series, avg 25 eps × 250 bytes): ~937 MB
- `titles_fts` (FTS5 index on title, original_title, tagline, overview): ~650 MB
- B-tree Indexes (`slug`, `media_type`, `release_year`, `popularity_score`, `vote_average`): ~900 MB
- **Total Estimated Footprint for 1M titles**: **~5.4 GB** — comfortably within a single 10 GB D1 database, with clean horizontal sharding options (e.g., separating `episodes` or `audit_logs` into a secondary D1 binding) if needed later.

### Query & Cost Guardrails

1. **Never call external metadata APIs on user page views.** All public pages read from D1 + KV edge cache.
2. **Cursor-based pagination** (`WHERE (popularity_score, id) < (?, ?)`) for deep discovery lists instead of expensive `OFFSET` scans.
3. **Covering & composite indexes** on `(media_type, status, popularity_score DESC)`, `(media_type, release_year DESC, vote_average DESC)`, and `slug` (UNIQUE).
4. **Strict Projection**: List/carousel queries only select card fields (`id, slug, title, media_type, release_year, poster_path, vote_average, certification, runtime_minutes`), never full synopses or JSON blobs.

---

## 4. Security, Auth & Compliance Architecture

- **Shared Utilora Auth**: Session-based / JWT cookie auth (`utilora_session`) with PBKDF2/scrypt password hashing (Web Crypto API compatible for Cloudflare Workers), RBAC (`user`, `moderator`, `admin`), and anonymous local-storage watchlist migration upon sign-in.
- **Secret Management**: All provider API keys (`TMDB_API_KEY`, `WATCHMODE_API_KEY`, `OMDB_API_KEY`) live strictly in Worker environment secrets, never exposed to `NEXT_PUBLIC_*` or client bundles.
- **Zero Piracy Policy**: No unauthorized streams, torrent links, or copyrighted video hosting. Official trailers use YouTube privacy-enhanced embeds (`youtube-nocookie.com`) with `autoplay=0` (never autoplaying with sound).
- **Ad & Affiliate Compliance**: Ad slots use reserved `min-height` containers (CLS < 0.1), lazy loading, consent gating, and explicit affiliate disclosures. Live ads remain disabled until policy approval.
