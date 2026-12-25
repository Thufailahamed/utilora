import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
// @ts-expect-error plain script without types
import { scan } from "../apps/play-games/scripts/scan.mjs";

const made: string[] = [];
function repo(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "scan-test-"));
  made.push(dir);
  mkdirSync(join(dir, "js"));
  for (const [name, text] of Object.entries(files))
    writeFileSync(join(dir, name), text);
  return dir;
}
afterAll(() =>
  made.forEach((d) => rmSync(d, { recursive: true, force: true })),
);
const MIT = "Permission is hereby granted, free of charge, to any person";

describe("game source scanner", () => {
  it("queues a clean permissive game for human review", () => {
    const result = scan(
      repo({
        LICENSE: MIT,
        "index.html": "<canvas></canvas>",
        "js/a.js": "onpointerdown; 'pointerdown'",
      }),
    );
    expect(result).toMatchObject({
      status: "license_review",
      license: "MIT",
      findings: [],
    });
  });
  it("rejects missing or non-commercial licences", () => {
    expect(scan(repo({ "index.html": "" })).status).toBe("rejected");
    expect(
      scan(
        repo({
          LICENSE: MIT,
          "README.md": "Music is CC BY-NC",
          "index.html": "",
        }),
      ).status,
    ).toBe("rejected");
  });
  it("sends trackers and dynamic code to security review", () => {
    const result = scan(
      repo({
        LICENSE: MIT,
        "index.html":
          "<script src='https://www.googletagmanager.com/x.js'></script>",
        "js/a.js": "eval(x)",
      }),
    );
    expect(result.status).toBe("security_review");
    expect(result.findings).toContain("tracking");
  });
});
