# Utilora Watch — Phase 11D: Free & Commercial-Safe Data Strategy ($0 Budget)

> **Objective**: Build a 100,000+ record entertainment metadata database legally permitted for a commercial, advertising-supported platform at **$0 initial data cost**.

---

## 1. Provider Evaluation Matrix

| Provider | Free Access | Commercial Use | API Key | Rate Limits | Bulk Import & DB Storage | Caching & Redistribution | Image Rights | Attribution | Streaming & Sri Lanka Coverage | Est. Monthly Cost |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Wikidata** ([query.wikidata.org](https://query.wikidata.org/)) | **Yes** | **Explicitly Permitted (CC0 1.0 Public Domain)** | None (polite `User-Agent` required) | ~60 req/min SPARQL; bulk JSON dumps available | **Permitted** (full DB storage & commercial use) | **Permitted** | Metadata only; images live on Wikimedia Commons (separate license check) | Not legally required (CC0), credited as `wikidata` | Excellent global coverage including **Sinhala (`si`), Tamil (`ta`), Malayalam (`ml`), Hindi (`hi`), Korean (`ko`), Japanese (`ja`)** | **$0** |
| **Wikimedia Commons** ([commons.wikimedia.org](https://commons.wikimedia.org/)) | **Yes** | **Depends per file** (`CC0`, `PD`, `CC BY 4.0`, `CC BY-SA 4.0`) | None | Polite rate limits | Store file URL & license metadata | Permitted per file's license | **Must filter out non-commercial (`NC`) or fair-use copyrighted posters**; only use `CC0`/`PD`/`CC BY` | Required for `CC BY` / `CC BY-SA` | Good for actor/director portraits & public-domain classic stills; limited modern posters | **$0** |
| **TVmaze** ([tvmaze.com/api](https://www.tvmaze.com/api)) | **Yes** | Free tier is **CC BY-SA 4.0** (commercial use allowed if share-alike + attribution met; commercial license removes share-alike) | None for free tier | 20 calls / 10 sec per IP | Caching & local DB storage allowed under CC BY-SA | Share-alike applies to derivative data on free tier | Episode/show images subject to TVmaze/upstream terms; verify before commercial hotlinking | Required (`TVmaze`) | Strong global TV & anime schedules; limited Sri Lankan TV | **$0** (or commercial plan later) |
| **TMDB** ([developer.themoviedb.org](https://developer.themoviedb.org/docs)) | Free **non-commercial** only | **Commercial license required** for ad-supported apps | API Key / Bearer Token | ~40–50 req/sec | Caching allowed; no competing raw bulk API | Must sync updates | CDN hotlinking (`image.tmdb.org`) permitted under commercial license | Required TMDB notice & logo | Excellent global & South Asian (including Sri Lankan) metadata | **$0 non-comm** / Commercial quote required |
| **OMDb API** ([omdbapi.com](https://www.omdbapi.com/)) | 1,000 req/day free | **Commercial use requires paid tier** | API Key | 1,000/day free; 100k+/day paid | Short-term cache only; no bulk redistribution | Restricted | Poster API on paid tiers | Credit OMDb | Good Hollywood/international IMDb-linked ratings | **$1–$10+/mo** |
| **Watchmode** ([api.watchmode.com](https://api.watchmode.com/)) | 1,000 req/mo dev | **Commercial plans permit ads & affiliate links** | API Key | Plan-based | Cache within provider TTL (24–72h) | Affiliate deep links permitted | Uses provider deep links | Brand guidelines | Covers 20+ countries; Sri Lanka (`LK`) streaming coverage limited (check plan) | **$0 dev** / Paid prod |
| **YouTube Data API v3** ([developers.google.com/youtube](https://developers.google.com/youtube/v3)) | 10,000 units/day | **Permitted** for embedding official trailers | Google API Key | 10,000 units/day | Video IDs cacheable up to 30 days | Must use official `youtube-nocookie.com` / IFrame | Thumbnails per YouTube ToS | YouTube player branding | Global trailers including Sinhala & Tamil | **$0** |

---

## 2. $0 Production-Safe Strategy

1. **Primary Metadata Backbone (100,000+ Records): Wikidata (CC0 1.0)**
   - Completely free, commercially permitted, zero API key required, supports resumable paginated SPARQL queries and full dumps.
   - Provides canonical QIDs, IMDb IDs (`P345`), TMDB IDs (`P4947`), release dates (`P577`), runtime (`P2047`), genres (`P136`), original language (`P364`), country of origin (`P495`), directors (`P57`), and cast (`P161`).
   - Strong coverage of **Sinhala cinema**, **Tamil**, **Malayalam**, **Bollywood**, **Korean**, **Japanese**, **Anime**, **Documentaries**, **TV series**, and **European cinema**.
2. **Artwork & Visuals ($0 Copyright-Safe)**
   - Do **not** hotlink copyrighted modern movie posters without a commercial TMDB/studio license.
   - Use **bespoke SVG typographic/editorial artwork** (`/api/artwork/[kind]/[slug]`) as our primary copyright-free visual system, and optionally pair with verified `CC0` / `Public Domain` Wikimedia Commons portraits/stills where license metadata is explicitly verified.
3. **Regional Streaming Availability (Including Sri Lanka `LK`)**
   - Until a commercial **Watchmode** key is added, display verified regional availability only where confirmed and show an honest *"Availability data pending commercial provider activation"* state for unverified regions (`LK`, `US`, `IN`, etc.).
4. **Estimated Monthly Operating Cost ($0–$5/mo at launch)**
   - **Cloudflare Pages / Workers**: Free tier (100,000 req/day).
   - **Cloudflare D1**: Free tier (5 GB storage, 5M row reads/day — sufficient for initial launch).
   - **Cloudflare KV / R2**: Free tier (10 GB R2, 100k KV reads/day).
   - **Metadata**: **$0/mo** via Wikidata CC0.
