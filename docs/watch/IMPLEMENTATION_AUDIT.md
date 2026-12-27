# Utilora Watch — Phase 11A: Complete Implementation Audit

> **Audit Date**: 2026-12-24  
> **Scope**: Full codebase inspection of `apps/web`, `apps/api`, `packages/core`, `packages/db`, `packages/ingestion`.

---

## Classification Legend

1. **Fully functional** — End-to-end backed by DB/API and verified.
2. **Partially implemented** — Works in part (e.g., local-only or missing server persistence/validation).
3. **UI only** — Static/informational page without backend persistence.
4. **Development fixture dependent** — Functional against `dev_fixture` data; requires real open/commercial data.
5. **Missing** — Not yet built.
6. **Blocked by external credentials** — Requires paid/commercial API keys or live Cloudflare account bindings.

---

## 1. Pages & Routes Audit

| Route                                             | Status                                       | Findings & Action Plan                                                                                                                                                                                                                                                      |
| :------------------------------------------------ | :------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/watch`                                          | **4. Dev fixture dependent** (Functional UI) | Renders hero, mood strip, 11 shelves, collections, people, calendar. Needs real Wikidata/TVmaze data + Phase 11C cinematic redesign (full-bleed hero, horizontal rails, quick preview, search overlay, mobile bottom nav).                                                  |
| `/watch/movies`, `/watch/tv`, `/watch/discover`   | **1. Fully functional** (DB + FTS5)          | Combinable URL-synced filters & sorting work against SQLite FTS5. Needs slide-out filter drawer & instant search autocomplete.                                                                                                                                              |
| `/watch/genre/[slug]`, `/watch/language/[slug]`   | **1. Fully functional**                      | Server-rendered filtered grids. Add `/watch/mood/[slug]` route as well.                                                                                                                                                                                                     |
| `/watch/movie/[slug]`, `/watch/tv/[slug]`         | **2. Partially implemented**                 | Detail layout, JSON-LD, region-aware Where to Watch, TV episode browser work. **Gaps**: Watchlist, personal ratings, notes, and episode progress currently only save to `localStorage` (no DB sync when signed in); no working "Write a Review" form. **Fix in Phase 11F**. |
| `/watch/people/[slug]`                            | **2. Partially implemented**                 | Shows bio, awards, and filmography. **Gap**: Missing "Follow Celebrity" persistence button. **Fix in Phase 11F**.                                                                                                                                                           |
| `/watch/mood`                                     | **1. Fully functional**                      | Calls `POST /api/watch/mood` deterministic scorer with family-safe filter & like/hide feedback.                                                                                                                                                                             |
| `/watch/collections`, `/watch/collections/[slug]` | **2. Partially implemented**                 | Lists and displays seeded collections. **Gap**: Users cannot create/manage custom collections. **Fix in Phase 11F**.                                                                                                                                                        |
| `/watch/upcoming`                                 | **4. Dev fixture dependent**                 | Queries upcoming titles and episodes from DB.                                                                                                                                                                                                                               |
| `/watch/library`                                  | **2. Partially implemented**                 | Reads/writes `localStorage` only; JSON export works. **Gap**: Needs DB synchronization when authenticated + cross-user privacy isolation. **Fix in Phase 11F**.                                                                                                             |
| `/watch/stats`                                    | **2. Partially implemented**                 | Computes stats from `localStorage` only. **Gap**: Needs server-backed stats + genre/language breakdown. **Fix in Phase 11F**.                                                                                                                                               |
| `/watch/auth`                                     | **3. UI only**                               | Currently a static notice linking to `/watch/library`. **Fix in Phase 11F**: Implement real registration, login, logout, HTTP-only session cookie, and anonymous-to-account watchlist migration.                                                                            |
| `/watch/admin`                                    | **2. Partially implemented**                 | Triggers `dev_fixture` dry-run/bulk sync. **Gaps**: Missing RBAC enforcement (`admin` role check), real Wikidata/TVmaze import controls, job history table, and audit log viewer. **Fix in Phase 11E & 11F**.                                                               |
| `/watch/tools/*` (7 tools)                        | **1. Fully functional**                      | `movie-roulette`, `compare`, `binge-calculator`, `watch-party`, `marathon`, `franchise-order`, `quiz` all work interactively.                                                                                                                                               |
| `/sitemap.xml`, `/robots.txt`                     | **1. Fully functional**                      | Dynamic XML sitemap and `robots.txt` excluding private/admin routes.                                                                                                                                                                                                        |

---

## 2. API Endpoints Audit

| Endpoint                                                                                    | Status                                 | Gaps / Action                                                                                                                                                |
| :------------------------------------------------------------------------------------------ | :------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/api/watch/discover`, `/api/watch/mood`, `/api/watch/availability`, `/api/watch/roulette`  | **1. Fully functional**                | Working against `@utilora/core` + SQLite.                                                                                                                    |
| `/api/watch/search` (autocomplete)                                                          | **5. Missing** (in Next.js `apps/web`) | Exists in `apps/api` Hono worker, missing in `apps/web/src/app/api/watch/search/route.ts`. **Fix in Phase 11F**.                                             |
| `/api/auth/register`, `/login`, `/logout`, `/me`                                            | **5. Missing**                         | `@utilora/core/auth` helpers exist, HTTP routes not wired yet. **Fix in Phase 11F**.                                                                         |
| `/api/watch/library`, `/api/watch/episodes`, `/api/watch/reviews`, `/api/watch/collections` | **5. Missing**                         | Needed for authenticated DB persistence & privacy isolation. **Fix in Phase 11F**.                                                                           |
| `/api/watch/admin/ingest`                                                                   | **2. Partially implemented**           | Unauthenticated and only runs `DevFixtureAdapter`. **Fix in Phase 11E & 11F**: Enforce admin session check and support `wikidata` / `tvmaze` real ingestion. |

---

## 3. Data & Providers Audit

| Provider / Source                                | Status                                 | Notes                                                                                                                                                                           |
| :----------------------------------------------- | :------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DevFixtureAdapter`                              | **4. Dev fixture dependent**           | 12 synthetic titles used for initial UI/test verification.                                                                                                                      |
| `WikidataAdapter`                                | **2. Partially implemented**           | Basic SPARQL query exists; needs rich multi-language/genre/director/runtime/Commons-image extraction, quality scoring, and resumable batching for real free commercial catalog. |
| `TvmazeAdapter`                                  | **2. Partially implemented**           | Basic `/shows?page=` parser exists; needs episode/network/image normalization (noting CC BY-SA 4.0 attribution).                                                                |
| `TmdbAdapter`, `WatchmodeAdapter`, `OmdbAdapter` | **6. Blocked by external credentials** | Require commercial API keys (`TMDB_API_KEY`, `WATCHMODE_API_KEY`, `OMDB_API_KEY`) for ad-supported production.                                                                  |
