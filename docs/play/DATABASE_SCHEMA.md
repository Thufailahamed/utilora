# Data

The catalog is a static JSON file. Guests keep everything in the browser:
`play.favorites`, `play.recent`, `play.progress`, `play.best.<slug>` and `play.nav` on the
site, plus each game's own saves on the games origin.

The optional online service uses D1 (`apps/api/migrations/0010_play.sql`):

| Table             | Holds                                                        |
| ----------------- | ------------------------------------------------------------ |
| `play_players`    | Nickname, hash of the profile key, visibility, synced data   |
| `play_runs`       | Server start time of a scored game, expires after 24 hours   |
| `play_scores`     | One row per run, with a flag for implausible rates           |
| `play_reports`    | Problem reports                                              |
| `play_stats`      | Daily totals per game and device class. No player or address |
| `play_overrides`  | Hidden and featured games                                    |
| `play_settings`   | Announcement                                                 |
| `play_candidates` | Import review queue                                          |

## API (`/api/v1/play`)

`POST /players`, `/session`, `/signout`; `GET|POST /me`; `POST /me/delete`, `/runs`,
`/scores`, `/reports`, `/events`; `GET /leaderboards/:slug?period=day|week|month|all`,
`/popular`, `/config`. POST bodies must be JSON. Operator routes are under
`/api/v1/admin/play` and use the existing admin token; actions go to `audit_log`.
