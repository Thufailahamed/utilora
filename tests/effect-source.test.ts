import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import {
  isCollectedPage,
  type EffectBrief,
} from "../packages/tool-registry/effects";
import { effectCode, effectShader } from "../apps/web/lib/effect-data";

const root = join(import.meta.dirname, "..");
const read = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"));

it("finds the published source of every effect that shows it", async () => {
  const codes = read("scripts/effects/codes.json");
  const shaders = read("scripts/effects/transitions.json");
  const effects = read(
    "packages/tool-registry/effects/catalog.json",
  ) as EffectBrief[];
  for (const e of effects)
    if (e.file) expect(await effectShader(e.file)).toBe(shaders[e.file]);
    else if (!isCollectedPage(e))
      expect(await effectCode(e.id)).toEqual(codes[e.id]);
});
