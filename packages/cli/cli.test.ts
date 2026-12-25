import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
it("runs shared calculation from stdin", () => {
  const run = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL("./index.ts", import.meta.url)),
      "tools",
      "execute",
      "percentage_calculator",
    ],
    { input: JSON.stringify({ mode: "of", a: 20, b: 150 }), encoding: "utf8" },
  );
  expect(run.status).toBe(0);
  expect(JSON.parse(run.stdout).output).toEqual({ value: 30 });
});
