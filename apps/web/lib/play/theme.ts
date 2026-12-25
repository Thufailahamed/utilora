/** The world a game is dressed in. The games are themed by the same rule in
    apps/play-games/scripts/skin.mjs, with styles in sdk/worlds.css. */
export function themeOf(game: { category: string; tags: string[] }) {
  if (game.tags.includes("dice") && !game.tags.includes("strategy"))
    return "slots";
  const themes: Record<string, string> = {
    puzzle: "mat",
    brain: "blueprint",
    board: "table",
    card: "casino",
    arcade: "arcade",
    word: "chalk",
    sports: "stadium",
  };
  return themes[game.category];
}
