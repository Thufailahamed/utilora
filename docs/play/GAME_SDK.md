# Utilora Game SDK, protocol 1

Source: `apps/play-games/sdk/utilora-sdk.js`. Messages are
`{ utilora: 1, type, session, payload }`.

| Direction   | Type        | Payload and meaning                            |
| ----------- | ----------- | ---------------------------------------------- |
| page → game | `init`      | New session id and `shareUrl` for invite links |
| page → game | `focus`     | Focus the game window                          |
| game → page | `ready`     | Game loaded                                    |
| game → page | `highscore` | `{ score }`, a new best in games that keep one |
| game → page | `result`    | `{ won, score?, seconds? }`, a finished game   |
| game → page | `daily`     | `{ diff, date }`, a daily board solved         |
| game → page | `error`     | `{ message }`                                  |

Games emit through `window.Utilora.emit(type, payload)`. Not every game reports results.

The page accepts a message only from its own frame, from the games origin, with the
current session id. The game accepts `init` only from its parent window; the games
origin's `frame-ancestors` header limits who that can be.

Pause, sound, save/restore, levels and ad breaks are not implemented. Achievements are
computed by the site from what it already records.
Restart reloads the frame.

The SDK also registers `sw.js`, which keeps opened games available offline.
