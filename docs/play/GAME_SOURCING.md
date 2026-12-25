# Game sourcing

Approved, rejected and quarantined repositories, with reasons and pinned commits, are
recorded in `apps/play-games/catalog/sources.json`.

## Adding a game

1. Review the licence and every asset of the source.
2. Add the source to `sources.json` with its exact commit.
3. Add the game to `catalog/games.mjs`.
4. Run `node scripts/import.mjs` in `apps/play-games`.
5. Start the games origin and the site, then run `node scripts/thumbnails.mjs <slug>`
   and `node scripts/card-art.mjs <slug>` (the card picture)
   and `node scripts/smoke.mjs` and `node scripts/smoke-features.mjs`.
6. Play the game by hand on desktop and a phone before releasing.

The importer fetches and copies files. It never runs a source repository's scripts.
Games that need a build step are not supported yet.

## Finding candidates

`node scripts/discover.mjs "<GitHub search>" [limit]` needs the GitHub CLI. It clones
without running anything, scans, writes `.cache/discovery.json` and, with
`ADMIN_ACCESS_TOKEN`, fills the admin import queue. There is no isolated build runner or
R2 upload, so sources that need a build step cannot be imported.

## Module sources (Pixel Arcade)

Each game is one script with no page of its own. The importer generates a page per
game that loads `sdk/pixel-host.js` (the small host API the modules call) and
`sdk/pixel-skin.css`. The module files are copied unchanged, and "How to play" text
is read from each module without running it. Selection, renames and removals are
in `catalog/pixel.mjs`.
