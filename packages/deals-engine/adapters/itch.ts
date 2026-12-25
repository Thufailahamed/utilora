import { parsePrice } from "../normalize.ts";
import type { Adapter, RawOffer } from "../types.ts";
import { ADULT, getText, records, str, time } from "./common.ts";
import { blocks, field } from "./xml.ts";

export const itch: Adapter = async (ctx) => {
  // Several shelves are read in turn: page 1 of each, then page 2 of each.
  const shelves = records(ctx.config.shelves);
  const turn = Number(ctx.cursor ?? 1);
  const shelf = shelves[(turn - 1) % shelves.length] ?? {};
  const page = shelves.length ? Math.ceil(turn / shelves.length) : turn;
  const kind = str(shelf.kind) || "game";
  const xml = await getText(
    ctx,
    `${str(shelf.feed) || str(ctx.config.feed)}?page=${page}`,
  );
  const items = blocks(xml, "item");
  const offers: RawOffer[] = [];
  for (const item of items) {
    const url = field(item, "link");
    const title = field(item, "plainTitle");
    const heading = field(item, "title") ?? "";
    const text = (field(item, "description") ?? "")
      .replace(/<img[^>]*>/g, "")
      .trim();
    if (!url || !title || ADULT.test(`${heading} ${text}`)) continue;
    const currency = field(item, "currency") ?? "USD";
    const now = parsePrice(field(item, "price") ?? "", true)?.amount ?? null;
    const full =
      parsePrice(field(item, "fullPrice") ?? "", true)?.amount ?? null;
    const pct = Number(field(item, "discountpercent")) || null;
    const free = Number(now ?? 0) === 0;
    // "Sales" of games that were free all along are not offers.
    if (pct && (!full || Number(full) === 0)) continue;
    if (now === null && pct) continue;
    const maker = new URL(url).hostname.split(".")[0]!;
    const genre = [...heading.matchAll(/\[([^\]]+)\]/g)]
      .map((m) => m[1]!)
      .filter((t) => !/[%$€£]|^free$/i.test(t));
    offers.push({
      externalId: url,
      title,
      merchant: { name: "itch.io", url: "https://itch.io" },
      url,
      sourceUrl: url,
      summary:
        text ||
        (free
          ? `${title} is a free ${kind} by ${maker} on itch.io.`
          : `${title} is ${pct}% off on itch.io.`),
      body: `Made by ${maker} and sold on itch.io.`,
      type: !free
        ? "percentage"
        : shelves.length
          ? "free_product"
          : "free_game",
      category: str(shelf.category) || "indie-games",
      tags: shelves.length ? [kind, ...genre] : genre,
      image: field(item, "imageurl"),
      imageRights: "Cover image from the itch.io feed",
      price: free ? "0" : now,
      originalPrice: pct ? full : null,
      currency,
      discountPct: pct,
      priceEvidence: pct
        ? `The itch.io feed lists ${pct}% off a full price of ${field(item, "fullPrice")}.`
        : null,
      expires: pct ? time(field(item, "saleends")) : null,
      redemption: free
        ? "Open the page.\nChoose Download or Run game. A donation prompt can be skipped.\nPick the file for your system."
        : "Open the page.\nChoose Buy now.\nPay on itch.io and download the file for your system.",
      popularity: Math.max(0, 0.7 - page * 0.05),
      evidence: {
        method: "source_feed",
        text: pct
          ? "Price, discount and end date come from the public itch.io sales feed."
          : "Listed as free in the public itch.io feed.",
        url,
      },
      verification: "source_checked",
    });
  }
  return {
    offers,
    cursor: items.length || shelves.length ? String(turn + 1) : null,
  };
};
