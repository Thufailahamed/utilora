# Utilora Home: architecture

Counts and test results are in [HOME_REPORT.md](HOME_REPORT.md). Sources and
licence rules are in [HOME_SOURCES.md](HOME_SOURCES.md).

## Parts

| Part                                               | Where                                                |
| -------------------------------------------------- | ---------------------------------------------------- |
| Record schema, search parser, licences, credits    | `packages/tool-registry/home/index.ts`               |
| Collection rules                                   | `packages/tool-registry/home/collections.ts`         |
| Plan model and geometry (walls, rooms, areas, SVG) | `packages/tool-registry/home/plan.ts`                |
| REST and MCP queries                               | `packages/tool-registry/home/server.ts`              |
| Calculator specs                                   | `packages/calculator-engine/groups/home.ts`          |
| Importers and publication step                     | `scripts/home/*.ts`                                  |
| Published library                                  | `apps/web/public/home-library`                       |
| Pages                                              | `apps/web/app/home`                                  |
| Browser code                                       | `apps/web/components/home`, `apps/web/lib/home-*.ts` |
| Admin page (read only)                             | `apps/admin/app/home-library`                        |

## Data flow

1. An importer reads a source, checks the licence of every file and writes
   `scripts/home/data/<category>.<source>.json` plus WebP previews in
   `apps/web/home-media`.
2. A person looks at contact sheets (`scripts/home/sheet.ts`) and lists rejected
   entries in `scripts/home/review.json`.
3. `scripts/home/finish.ts` validates every record, drops rejected entries and
   writes the lists, 64 detail shards, collections, credits and the summary.
   `--prune` also deletes preview files that no record uses.

The website, REST API (`/api/v1/home`) and MCP tools
(`search_home_resources`, `get_home_resource`) read the same static files.

## Search

`parseHomeQuery` turns "two-story houses under 2,000 square feet" into
conditions. An entry only matches a condition when its record states that fact.
An entry without a recorded area is left out of an area search; the area is never
guessed. Colour similarity uses the palette measured from each preview.

## Planner

One plan model feeds the SVG editor, the 3D view, the exports and the takeoff.
Units inside the model are metres. Walls are centre lines with a thickness. Rooms
are found as closed loops of walls, and their area is measured between the inside
faces.

| Function                                                             | Status                  |
| -------------------------------------------------------------------- | ----------------------- |
| Walls, rooms, doors, windows, wall thickness, dimension labels       | Works                   |
| Snapping to grid, corners and walls                                  | Works                   |
| Furniture: basic shapes and imported 3D models, move, turn, resize   | Works                   |
| Several floors, wall and floor finishes, undo and redo, zoom and pan | Works                   |
| Saving in the browser, project file import and export                | Works                   |
| PNG, SVG and PDF export                                              | Works                   |
| 3D orbit view, walk mode with wall collision, sun time, lamps, PNG   | Works                   |
| Stair openings between floors, sloped roofs, curved walls            | Not modelled            |
| DXF or IFC export                                                    | Not included            |
| Structure, fire or building code checks                              | Not included, by design |

A material picture is drawn as a 2 m tile because the sources do not all publish
a real size. The planner says so next to the control.

### Engines that were considered

| Project       | Licence | Why it was not used                                             |
| ------------- | ------- | --------------------------------------------------------------- |
| react-planner | MIT     | No recent maintenance: last push in 2024                        |
| blueprint3d   | MIT     | No recent maintenance: last push in 2021                        |
| openPlan3D    | MIT     | Written in Svelte, so it cannot share components with this site |
| neonplan3d    | MIT     | Made for Home Assistant dashboards                              |
| aedifex       | MIT     | Needs WebGPU; about 192 MB of repository                        |
| Three.js      | MIT     | **Used** for the 3D view                                        |

A small editor on the shared plan model keeps one source of geometry for the
drawing, 3D view, exports and measurements. React Three Fiber was not added:
the scene is rebuilt from the plan in one function and has no React components.

### Performance

Three.js, the model loader and the PDF engine load only when they are used.
Models are simplified, quantised and use WebP textures. The 3D view draws only
when something changes, limits the pixel ratio and shows a message when WebGL is
missing. The 2D editor works without WebGL.

## Storage and accounts

Projects, plans, saved entries and comparisons stay in local storage. There is no
consumer account system in this repository, so there is no cloud sync and the
interface does not offer one. A home project also creates an entry in the general
workspace.

## Cloudflare

Lists and records are static assets of the web Worker. Pictures and 3D models
live in a private R2 bucket, `utilora-home-library`, bound as `HOME_LIBRARY`.
`app/home-library/[folder]/[file]/route.ts` answers `/home-library/...webp` and
`.glb` from the bucket. On a developer machine the same route reads
`apps/web/home-media`, which is not committed.

The deployed Worker starts in `apps/web/workers/site.mjs`. It answers library
files itself and passes the rest to the app. `apps/web/lib/edge-cache.ts` marks
every answer that is not clearly public as `no-store`, because Cloudflare's
Workers cache stores unmarked answers by default. Private pages, cookies, API
routes, errors and signed requests are never stored. The cache is keyed by
Worker version, so each deployment starts empty.

The cache is switched on by `"cache": { "enabled": true }` in `wrangler.json`,
for staging only. With it on, Cloudflare bills static file requests as Worker
requests; they are free otherwise. Decide on that cost before enabling it for
production. A cache inside the Worker does not help, because loading the Worker
is the slow part.

To publish new files, run `finish.ts --prune`, then `upload.ts`. The uploader
sends new and changed files only and keeps their hashes in
`scripts/home/uploaded.json`. It never deletes from the bucket.

| Service          | Status   | When it becomes necessary                                                               |
| ---------------- | -------- | --------------------------------------------------------------------------------------- |
| Static assets    | In use   | Limit of 20,000 files per Worker on the free plan, shared with the design library       |
| R2               | In use   | Pictures and models. Free up to 10 GB and 10 million reads a month for the account      |
| D1               | Not used | When lists are too large to filter in the browser, at about 10,000 entries per category |
| KV, Queues, Cron | Not used | With D1, for scheduled imports                                                          |

Model conversion and image resizing run on a developer machine, not in a Worker.

## Calculators

Eleven calculators were added to the shared engine. Eight existing construction
calculators are reused. Every price and rate is entered by the user. The formulas
are in `docs/FORMULA_REGISTRY.md`. Results are estimates and exclude site
conditions, local code and taxes unless a field says otherwise.
