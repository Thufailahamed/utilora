import type { Adapter, RawOffer } from "../types.ts";
import { ADULT, day, getJson, records, str } from "./common.ts";

export const CHEAPSHARK_STORES: Record<string, [name: string, url: string]> = {
  1: ["Steam", "https://store.steampowered.com"],
  2: ["GamersGate", "https://www.gamersgate.com"],
  3: ["Green Man Gaming", "https://www.greenmangaming.com"],
  7: ["GOG", "https://www.gog.com"],
  11: ["Humble Store", "https://www.humblebundle.com"],
  13: ["Ubisoft Store", "https://store.ubisoft.com"],
  15: ["Fanatical", "https://www.fanatical.com"],
  21: ["WinGameStore", "https://www.wingamestore.com"],
  23: ["GameBillet", "https://www.gamebillet.com"],
  25: ["Epic Games Store", "https://store.epicgames.com"],
  27: ["Gamesplanet", "https://us.gamesplanet.com"],
  30: ["IndieGala", "https://www.indiegala.com"],
  32: ["AllYouPlay", "https://www.allyouplay.com"],
  35: ["DreamGame", "https://www.dreamgame.com"],
};
export const cheapshark: Adapter = async (ctx) => {
  const page = Number(ctx.cursor ?? 0);
  const list = records(
    await getJson(
      ctx,
      `https://www.cheapshark.com/api/1.0/deals?onSale=1&pageSize=60&pageNumber=${page}`,
    ),
  );
  const offers: RawOffer[] = [];
  for (const d of list) {
    const store = CHEAPSHARK_STORES[str(d.storeID)];
    const title = str(d.title);
    if (!store || !title || ADULT.test(title)) continue;
    const sale = str(d.salePrice);
    const normal = str(d.normalPrice);
    const rating = Number(d.steamRatingPercent);
    const count = Number(d.steamRatingCount);
    const app = str(d.steamAppID);
    const thumb = str(d.thumb);
    const free = Number(sale) === 0;
    offers.push({
      externalId: `${str(d.storeID)}-${str(d.gameID)}`,
      title: free ? `${title}, free on ${store[0]}` : title,
      merchant: { name: store[0], url: store[1] },
      url: `https://www.cheapshark.com/redirect?dealID=${str(d.dealID)}`,
      sourceUrl: `https://www.cheapshark.com/search#id:${str(d.gameID)}`,
      summary: free
        ? `${title} costs nothing on ${store[0]} at the moment. The usual US price is $${normal}.`
        : `${title} is down from $${normal} to $${sale} on ${store[0]}, a ${Math.round(Number(d.savings))}% saving.`,
      body:
        count >= 50 && rating > 0
          ? `Steam players rate it ${rating}% positive from ${count.toLocaleString("en-US")} reviews.`
          : null,
      type: free ? "free_game" : "percentage",
      category: "pc-games",
      tags: ["pc game"],
      image: new RegExp(`/apps/${app}/capsule_231x87\\.jpg`).test(thumb)
        ? thumb.replace("capsule_231x87", "header")
        : thumb || null,
      imageRights: "Store artwork supplied by CheapShark",
      price: sale,
      originalPrice: normal,
      currency: "USD",
      priceEvidence: `CheapShark listed $${sale} against a normal price of $${normal} on ${day(ctx.now)}.`,
      terms:
        "Prices are in US dollars. The store may show another price in your region.",
      redemption: `Open the store page.\nCheck the price in your region.\nBuy or claim the game with your ${store[0]} account.`,
      product: { ref: `cheapshark:${str(d.gameID)}`, name: title },
      popularity:
        Math.min(1, Math.log10(1 + (count || 0)) / 5.5) *
        ((rating || 50) / 100),
      evidence: {
        method: "source_api",
        text: `Price and discount returned by the CheapShark API for ${store[0]}.`,
        url: "https://www.cheapshark.com",
      },
      verification: "source_checked",
    });
  }
  return { offers, cursor: list.length === 60 ? String(page + 1) : null };
};
