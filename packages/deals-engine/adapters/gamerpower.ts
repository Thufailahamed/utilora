import type { Adapter, RawOffer } from "../types.ts";
import { ADULT, getJson, records, str, time } from "./common.ts";

const STORES: [RegExp, string, string][] = [
  [/epic games/i, "Epic Games Store", "https://store.epicgames.com"],
  [/itch\.io/i, "itch.io", "https://itch.io"],
  [/gog/i, "GOG", "https://www.gog.com"],
  [/ubisoft/i, "Ubisoft Store", "https://store.ubisoft.com"],
  [/steam/i, "Steam", "https://store.steampowered.com"],
];
export const gamerpower: Adapter = async (ctx) => {
  const offers: RawOffer[] = [];
  for (const g of records(
    await getJson(ctx, "https://www.gamerpower.com/api/giveaways"),
  )) {
    const raw = str(g.title);
    const text = str(g.description);
    if (str(g.status) !== "Active" || !raw || ADULT.test(`${raw} ${text}`))
      continue;
    const platforms = str(g.platforms);
    const kind = str(g.type);
    const store = STORES.find(([pattern]) =>
      pattern.test(`${platforms} ${raw}`),
    );
    const worth = /^\$(\d+(?:\.\d+)?)$/.exec(str(g.worth))?.[1] ?? null;
    const keys = /\bkeys?\b/i.test(`${raw} ${text}`);
    const steps = str(g.instructions)
      .split(/\r?\n/)
      .map((l) => l.replace(/^\s*\d+[.)]\s*/, "").trim())
      .filter(Boolean);
    offers.push({
      externalId: str(g.id),
      title: raw
        .replace(/\s+(Steam Key |Key |In-Game |DLC )?Giveaway$/i, "")
        .trim(),
      merchant: store
        ? { name: store[1], url: store[2] }
        : {
            name: "GamerPower partner offers",
            url: "https://www.gamerpower.com",
          },
      url: str(g.open_giveaway_url) || str(g.gamerpower_url),
      sourceUrl: str(g.gamerpower_url),
      summary: text,
      type:
        kind === "Game" && !keys
          ? "free_game"
          : keys
            ? "giveaway"
            : "free_product",
      category: kind === "Game" ? "gaming" : "game-add-ons",
      categories: /android|ios/i.test(platforms) ? ["mobile-apps"] : [],
      tags: platforms.split(",").map((p) => p.trim()),
      image: str(g.image) || str(g.thumbnail) || null,
      imageRights: "Artwork supplied by GamerPower.com",
      price: "0",
      originalPrice: worth,
      currency: "USD",
      priceEvidence: worth
        ? `GamerPower lists a usual value of $${worth}.`
        : null,
      expires: time(g.end_date),
      redemption: steps.join("\n") || null,
      terms: keys
        ? "The number of keys is limited and may run out early."
        : null,
      popularity: Math.min(1, Math.log10(1 + (Number(g.users) || 0)) / 5),
      evidence: {
        method: "source_api",
        text: "Listed as active by the GamerPower API.",
        url: str(g.gamerpower_url),
      },
      verification: "source_checked",
    });
  }
  return { offers, cursor: null };
};
