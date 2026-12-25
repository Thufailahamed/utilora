# Design library: architecture

The design library adds icons, fonts, illustrations, textures, patterns, mockups and wallpapers beside the existing gradient library. Counts are in `DESIGN_ASSET_CATALOG.md`.

## Data flow

1. Importers in `scripts/design` read public sources and write reviewed records to `scripts/design/data` and `scripts/design/sources.json`.
2. `finish.ts` validates every record again and writes the published files to `apps/web/public/design`, plus small summaries to `packages/tool-registry/design`.
3. The website, REST API, MCP servers and admin app read those files. There is no database.

| File below `/design`                           | Content                                                     |
| ---------------------------------------------- | ----------------------------------------------------------- |
| `sets.json`                                    | One record for each icon or illustration set                |
| `icons-index.json`, `illustrations-index.json` | Drawing names by set, used for search                       |
| `packs/<set>/<n>.json`                         | SVG drawings in packs of about 300 kB, loaded when shown    |
| `fonts.json`, `textures.json`, and so on       | Short records for browsing and search                       |
| `items/<category>/<0-63>.json`                 | Full records in 64 shards, used by detail pages and the API |
| `<category>/<id>.webp`                         | Previews, only for resources that cannot be linked          |
| `licenses/`                                    | Licence texts and `NOTICE.txt` with font copyright lines    |

On Cloudflare these files come from the private R2 bucket `utilora-design-library`, bound as `DESIGN_LIBRARY`. The Worker entry answers for every `/design` address with a file extension (`apps/web/lib/design-media.ts`), and server pages read the same bucket. `apps/web/public/.assetsignore` keeps the folder out of the Worker upload. Everywhere else, Next serves `apps/web/public/design`, which stays the source.

After an import run `scripts/design/upload.ts`, then deploy. A deployment without the upload shows old or missing files; `upload.ts --check` fails in that case. The upload changes the live files at once, before the new site is deployed. `wrangler dev` uses an empty local bucket unless the binding is set to `"remote": true`.

Packs and shards keep the number of requests and uploads low. The API and MCP Workers do not bundle the catalogue; they read it from `WEB_ORIGIN`. The local MCP server reads it from `UTILORA_WEB_ORIGIN` and reports `DESIGN_LIBRARY_NOT_CONFIGURED` without it.

## Linked previews

A record with a `link` field has no hosted file. The field is a short code such as `w:<path>`, and `previewUrl()` turns it into an address on the publisher's server. Only the hosts in `LINK_HOSTS` are possible, and the content security policy lists the same hosts. GitHub files are read through jsDelivr at a fixed commit. Fonts work the same way through `fontUrl()`.

Some publishers do not allow scripts to read their pictures. When a tool needs the pixels, for example to insert a wallpaper in the template editor, `/design/picture/<category>/<id>` passes the one known picture through. It accepts only published records, limits the size to 8 MB and is cached for a day.

## Effects

`/design/effects` lists web animations and UI components, each a single HTML page. Utilora originals use no library. Pages from other projects are plain HTML and CSS, or React.

| Part                               | Purpose                                                             |
| ---------------------------------- | ------------------------------------------------------------------- |
| `scripts/effects/src/<id>.html`    | Source of a Utilora original: description, style, markup and script |
| `scripts/effects/collect/`         | Tools and choices for pages from other projects, see its README     |
| `scripts/effects/collected.json`   | Descriptions, authors and pinned versions of those pages            |
| `scripts/effects/refused.json`     | Collected pages taken out after the import, with the reason         |
| `scripts/effects/kit.js`           | Small helpers. The build copies in only those an effect uses        |
| `scripts/effects/transitions.json` | Collected GL Transitions shaders at the pinned commit               |
| `scripts/effects/review.json`      | Shaders left out, with the reason                                   |
| `scripts/effects/build.ts`         | Writes the catalogue, the public pages and the source for the site  |
| `scripts/effects/flashes.ts`       | Finds shaders that flash, which then never play unasked             |
| `scripts/effects/posters.ts`       | Runs every effect in Chrome, reports errors and saves a still       |
| `packages/tool-registry/effects/`  | Contract, catalogue, and the runner for collected shaders           |
| `apps/web/components/effects/`     | Gallery, card, stage and code view                                  |

To add an original, write the source file, then run `build.ts` and `posters.ts`.
Clickable targets need `data-tap`, and hover effects use the `hover` helper, so
that the preview driver (`autoplay.js`) can operate them.

Interface parts such as docks, tabs and menus use `subject: components`. They have
their own tile on `/design` and open at `/design/effects?kind=components`. They
must work with a keyboard, state their roles, and keep working with reduced motion.

The public files are in `apps/web/public/design/effects`: `pages/<id>.html` is the
demo, `code/<id>.json` the React source, `source/<0-63>.json` the text that effect
pages read on the server, `vendor/` the shared scripts and
`licenses/` the notices. Demos are not next to the effect pages, because the host
would serve `<id>.html` at the address of the effect page. The browser loads the
code of collected effects from these files. A download has the shared scripts
written into it.

Collected code is not ours and was not audited line by line, so it never runs with
access to the site. Frames are sandboxed, and a content security policy sandboxes
`pages/` when opened directly.

Demos run in `<iframe sandbox="allow-scripts">` with `srcdoc`, so they have no
origin and no access to the site. Their pictures therefore need the
`Access-Control-Allow-Origin` header, which `design-media.ts` sets on Cloudflare
and `next.config.ts` sets elsewhere. The gallery runs at most four
demos, only after scrolling has stopped, and none with reduced motion.

Gallery previews of collected shaders fetch the shader from jsDelivr. The effect
page has it built in.

## Contract

`packages/tool-registry/design/index.ts` holds the types, licence table, search, SVG output and credit lines. `svg.ts` holds the SVG allowlist. `server.ts` holds the search and read functions that the API and MCP share.

## Routes

| Route                                               | Purpose                                                         |
| --------------------------------------------------- | --------------------------------------------------------------- |
| `/design`                                           | Hub with categories, recently viewed items and collections      |
| `/design/<category>`                                | Search and filters                                              |
| `/design/<category>/<id>`                           | One set, or one resource                                        |
| `/design/collections`, `/design/collections/<slug>` | Rule-based collections                                          |
| `/design/search`, `/design/favorites`               | Search everything; saved items with a credit export (`noindex`) |
| `/design/sources`                                   | Sources, licences and the takedown route                        |
| `/design/gradients`                                 | Permanent redirect to `/gradients`, which keeps its URLs        |

Favorites and recently viewed items stay in local storage. "Popular" is not shown because usage is not measured.

## Integrations

- Template editor: the "Icons, art and backdrops" panel searches and inserts resources. The credit is stored in the layer name. This one editor serves the resume, presentation, poster, social and business card templates.
- REST: `GET /api/v1/design?category=icons&q=rocket` and `GET /api/v1/design/<category>/<id>`.
- MCP: `search_design_resources` and `get_design_resource`.
- Admin: `/design` shows sources, refusals, duplicates, storage and takedowns. It is read-only.

The image editor does not have an insert panel yet.
