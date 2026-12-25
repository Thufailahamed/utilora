# Architecture

| Part                     | Location                                               |
| ------------------------ | ------------------------------------------------------ |
| Pages                    | `apps/web/app/play/`                                   |
| Components               | `apps/web/components/play/`                            |
| Registry (generated)     | `apps/web/lib/play/registry.generated.json`            |
| Screenshots              | `apps/web/public/play/thumbs/`                         |
| Card, tile and hero art  | `apps/web/public/play/{cards,boards,hero}/`            |
| Importer, SDK, catalog   | `apps/play-games/`                                     |
| Game bundles (generated) | `apps/play-games/games/`, served from their own origin |

Game pages are prerendered. A game runs in an `iframe` pointed at the games origin, so
third-party code never executes on the website's origin. `NEXT_PUBLIC_GAMES_ORIGIN`
names that origin. A production build without it shows games as unavailable, marks
Play `noindex` and leaves it out of the sitemap.

Play uses the site's header, footer and theme. Styles are prefixed `pl-`.

The online service is optional: Hono routes in `apps/api/play.ts` on the existing Worker
and D1. Set `UTILORA_PLAY_API_URL` when building the website and it rewrites `/play-api`
to that Worker; without it, profiles, leaderboards, reports and counts are hidden and
everything else works. The operator page is `apps/admin/app/play/`.

Departures from the original brief: no Tailwind, shadcn/ui or Motion (the site's CSS
variables are used), and no R2 or Durable Objects.
