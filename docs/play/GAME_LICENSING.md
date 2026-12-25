# Game licensing

- Accepted: MIT, Apache-2.0, BSD, CC0. Licence texts ship at `<games origin>/licenses/`.
- GPL-3.0 (Hextris, Space Huggers): the shipped files are the unminified source with our changes, and
  the game page links the upstream commit.
- Rejected: non-commercial or ad-restricted assets, borrowed commercial art,
  unclear ownership.
- Trademarked titles are renamed (for example "Four in a Row", "Brick Breaker").

The review was a desk review of repository licences and README asset notes by an AI
agent. It is not legal advice. A person should confirm it before launch, especially
HexGL's art and audio, which rely on the README's blanket MIT statement.

Pixel Arcade (MIT) was first quarantined as a whole, then approved game by game.
Left out: trademarked or imitated titles, games using the bundled word corpus or
remote APIs, trivia quizzes, gambling games and duplicates. The repository looks
largely machine-generated, so the MIT grant and the provenance of its inline word,
clue, proverb and quote lists need the same human check as the rest.

Later sources: mashukui/web-games, radius-raid, spacepi, elematter and canvas-td (MIT) and
Space Huggers (GPL-3.0, KilledByAPixel). Commits and notes are in
`apps/play-games/catalog/sources.json`. The same desk-review limit applies.
