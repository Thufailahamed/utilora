# Implementation progress (2026-12-24)

## Done

- 207 games from 12 reviewed sources under `/play`.
- Home, search (category, difficulty, length, play style, typo tolerance), category,
  collection, game, favorites, recent, daily, profile, leaderboards, policies, credits and
  licensing pages. Collapsible sidebar and phone bottom bar.
- Progress, levels and achievements on the device. Optional profiles with sync, unverified
  leaderboards, problem reports and anonymous counts (needs the API, see ARCHITECTURE.md).
- Operator page in the admin app. Discovery and static scan script with a review queue.
- Invite-link two-player in ten games. Offline cache for opened games. Ad slots, inert.

## Checked (local, desktop Chrome)

- `smoke.mjs`: all 207 games load and report ready (production build).
- `smoke-features.mjs`: profile, leaderboard, report, sync to a second browser, daily,
  online move between two browsers, no sideways scroll at 375 px, offline reload, delete.
- `axe.mjs`: no violations on nine Play pages, dark desktop and light phone.
- API tests, scanner tests, progress tests; admin actions driven on a local admin build.

"Loads and reports ready" is not the same as played through. Each game still needs a
human play test on desktop and phone.

## Not done

- Firefox, Safari, real phones, screen reader, Lighthouse.
- 500 games, friends, private lobbies, tournaments, developer submission portal,
  isolated build runner for sources that need a build, R2 storage.
- Ratings. Retention, active-user and session-length analytics.
- Legal review of licences and assets. Deployment.
