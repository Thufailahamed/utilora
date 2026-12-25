# Utilora Home: status report

Date: 24 December 2026. Deployed to staging only:
<https://utilora-web-staging.thufailahamed627.workers.dev/home>. Production is
unchanged.

## Library

| Category     | Hosted | External links | Target | Hosted share of target |
| ------------ | ------ | -------------- | ------ | ---------------------- |
| Houses       | 326    | 10             | 3,000  | 11%                    |
| Floor plans  | 124    | 0              | 2,000  | 6%                     |
| Interiors    | 291    | 1              | 5,000  | 6%                     |
| Gardens      | 303    | 0              | 2,000  | 15%                    |
| Furniture    | 321    | 0              | 2,000  | 16%                    |
| Materials    | 1,725  | 0              | 1,500  | 115%                   |
| Organization | 79     | 0              | 1,500  | 5%                     |
| Renovation   | 76     | 109            | 2,000  | 4%                     |
| Exteriors    | 116    | 0              | 1,000  | 12%                    |
| **Total**    | 3,361  | 120            | 20,000 | 17%                    |

- The first goal, 1,000 verified resources, is met. The 20,000 target is not.
- Materials reuse records and previews of the design library (ambientCG and Poly
  Haven). They are not copies and are not new downloads.
- 128 furniture entries are 3D models from Poly Haven. The rest are CC0 museum
  objects, shown as references and not as products for sale.
- 169 of the garden entries are plants with USDA growing data and GBIF names.
- No picture was generated. Pictures were reviewed on contact sheets, at small
  size, and 1,057 were rejected as off topic, unclear or repeated.

### Licences of hosted entries

| Licence            | Entries |
| ------------------ | ------- |
| CC0 1.0            | 2,120   |
| CC BY-SA (2.0–4.0) | 787     |
| CC BY (2.0–4.0)    | 234     |
| Public domain      | 220     |

Licence data comes from each publisher's own record. NC and ND files are not
accepted. Credits are in `/home-library/CREDITS.txt` and on every detail page.
Sources and rejection reasons are on `/home/sources` and in `HOME_SOURCES.md`.

## Storage and cost

| Item                   | Files | Size   | Place                                    |
| ---------------------- | ----- | ------ | ---------------------------------------- |
| Pictures and 3D models | 1,764 | 117 MB | Private R2 bucket `utilora-home-library` |
| Lists and records      | —     | 6 MB   | Static assets of the web Worker          |

- 20 uploaded files were downloaded again and were identical to the originals.
  Cloudflare
  reports 1,764 objects and 117 MB in the bucket.
- R2 is free up to 10 GB, one million writes and ten million reads a month,
  shared by the whole account. Other buckets exist in that account and their
  size was not checked.
- At 20,000 resources the bucket would hold an estimated 1.5 GB.

## Calculators

Eleven new calculators on the shared engine: see `HOME_ARCHITECTURE.md`. Eight
existing construction calculators are linked. Users enter every price and rate.
Results are estimates and need a professional check before building.

## Planner

- 2D: walls to scale, doors, windows, rooms with floor area, furniture, several
  floors, undo, metric and imperial units.
- 3D: orbit view with open walls, walk mode, time of day and lamps.
- Export: PNG, SVG, PDF and project file. Plans are stored in the browser.
- Missing: stair openings between floors and DXF export.

## Checks

| Check                                               | Result                    |
| --------------------------------------------------- | ------------------------- |
| Type checks: web, admin, API, MCP, mobile, packages | Pass                      |
| ESLint, whole repository                            | Pass                      |
| Package boundaries                                  | Pass                      |
| Home unit tests                                     | 35 of 35                  |
| Quality matrix                                      | 931 of 931 tools          |
| Full unit suite                                     | See below                 |
| Home browser tests, Chrome desktop and mobile       | 32 of 32, with axe checks |
| Existing-site browser tests                         | 86 of 88, see below       |
| Web and admin builds, API bundle                    | Pass                      |
| Local Worker test (`verify:workers`)                | Pass                      |

Full unit suite: 1,691 of 1,696 passed in one run on a busy computer. Three of
the five failures were 30-second time limits and passed when run alone. One was
an outdated count, now corrected. The last, `folders.test.ts`, checks files of
unrelated work that was in progress.

Existing-site browser tests: seven suites, desktop and mobile, including the
layout sweep of all 931 tools. The two failures are one test in
`phase1.spec.ts` that still expects `/audio` to be unpublished.

### Staging

- Version `ecf7df1b-265f-4549-a9b0-86063f96167f`, with a `noindex` header. The
  build is a copy of the working folder, including unrelated unfinished work.
- 32 of 32 Home browser tests pass against the live site and the real bucket.
- The Worker is 61,950 KiB. The project notes give a limit of 64 MiB, so about
  5% is left.
- Source maps are not uploaded, because they exceed the 60 MiB limit of
  Cloudflare. Error traces therefore show bundled code.
- Speed measured from one location (Mumbai edge), time to first byte. Cloudflare's
  Workers cache is on for staging:

  | Request                   | Before     | First visit | Repeat visit |
  | ------------------------- | ---------- | ----------- | ------------ |
  | Pages                     | 2.0-2.9 s  | 1.5-3.6 s   | 0.15-0.23 s  |
  | 3D models                 | 1.35-1.5 s | 1.2-1.5 s   | 0.14-0.24 s  |
  | 20 pictures, all complete | -          | 9.3 s       | 0.4 s        |

- The first visit after a deployment is still slow. The Worker itself needs 7 ms
  for a stored answer; the rest of the 1-2 seconds is spent outside it, most
  likely loading the 60 MB bundle. Making the bundle smaller would fix this.
- `/folders` failed to build because its hero names designs that were not in the
  catalog yet. The staging copy uses existing designs there; the repository was
  not changed.
- There is no staging API, so API features do not work there. Staging and
  production are both configured to read the same picture bucket.

### Not verified

- Firefox, WebKit, physical phones and a manual screen-reader pass.

## Blockers and limits

- **Growth:** Commons yields few usable pictures for storage, renovation and
  plans. Openverse stopped answering after three searches. More volume needs an
  Openverse key, a Sketchfab token or agreements with plan publishers.
- **Commercial catalogues** (Houzz, Houseplans, Architectural Designs) need
  written permission.
- **Accounts:** the site has no consumer accounts, so there is no cloud sync.
- **Colour words:** search reads titles, types and styles. "Blue kitchen" finds
  nothing unless a title says blue; the palette filter covers colour.
