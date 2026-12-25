import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { themeOf } from "../apps/web/lib/play/theme";
import registry from "../apps/web/lib/play/registry.generated.json";

const file = (path: string) =>
  new URL(`../apps/play-games/${path}`, import.meta.url);
const sources = JSON.parse(
  readFileSync(file("catalog/sources.json"), "utf8"),
) as { approved: { repo: string; commit: string; license: string }[] };

describe("play registry", () => {
  it("has unique slugs", () => {
    expect(new Set(registry.map((g) => g.slug)).size).toBe(registry.length);
  });

  it("publishes only games from an approved source at its pinned commit", () => {
    for (const game of registry) {
      expect(sources.approved, game.slug).toContainEqual(
        expect.objectContaining({
          repo: game.repo,
          commit: game.commit,
          license: game.license,
        }),
      );
      expect(game.sections.length, game.slug).toBeGreaterThan(0);
    }
  });

  it("ships each game with an entry page, SDK and screenshot", () => {
    for (const game of registry) {
      const html = readFileSync(file(`games/${game.entry}`), "utf8");
      expect(html, game.slug).toContain("utilora-sdk.js");
      expect(html, game.slug).not.toMatch(
        /adsbygoogle|googlesyndication|googletagmanager|google-analytics/,
      );
      expect(
        existsSync(
          new URL(
            `../apps/web/public/play/thumbs/${game.slug}.jpg`,
            import.meta.url,
          ),
        ),
        game.slug,
      ).toBe(true);
    }
  });

  it("frames each themed game in the world the game itself uses", () => {
    for (const game of registry) {
      if (!/^(wavde|pixel|wg)\//.test(game.entry)) continue;
      const html = readFileSync(file(`games/${game.entry}`), "utf8");
      expect(html, game.slug).toContain(`data-play="${themeOf(game)}"`);
      expect(html, game.slug).toContain("worlds.css");
    }
  });
});
