# Utilora Play: master plan

Utilora Play is the games section of the Utilora website, under `/play`.

## Principles

- Reuse open-source games. Do not write games from scratch.
- Publish only games whose code and assets have been reviewed.
- Static first: no server work per visit.
- No invented ratings, player counts or popularity.

## Phases

| Phase | Scope                                      | State                                                          |
| ----- | ------------------------------------------ | -------------------------------------------------------------- |
| 0–2   | Architecture, pages, sandboxed player, SDK | Done                                                           |
| 3     | Importer                                   | Pinned importer, discovery, scanner, queue. No build isolation |
| 4, 6  | 50, then 150 games                         | 207 published, not human play tested                           |
| 5     | Engagement                                 | Progress, levels, achievements, optional profiles, boards      |
| 7     | Daily challenges                           | Done: daily page, history calendar, share                      |
| 8     | SEO and monetization                       | Metadata, sitemap, structured data. Ad slots inert             |
| 9     | 500 games                                  | Not reached                                                    |
| 10    | Multiplayer and community                  | Invite-link play and offline cache. No rooms, friends,         |
|       |                                            | tournaments or developer submission portal                     |
| 11    | Audits and production deployment           | Automated checks only. Not deployed                            |
