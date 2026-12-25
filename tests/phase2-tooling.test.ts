import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const generator = join(repoRoot, "scripts/create-tool.mjs");

function runGenerator(args: string[]) {
  return spawnSync(process.execPath, [generator, ...args], {
    cwd: repoRoot,
    encoding: "utf8",
  });
}

describe("Phase 2 tool scaffolding generator", () => {
  it("creates unpublished scaffold files in an output root, validates inputs and refuses overwrite", () => {
    const dir = mkdtempSync(join(tmpdir(), "utilora-scaffold-"));
    try {
      const registryBefore = readFileSync(
        join(repoRoot, "packages/tool-registry/index.ts"),
        "utf8",
      );
      const registryLengthBefore = registryBefore.length;
      const created = runGenerator([
        "--name",
        "Sample Draft Tool",
        "--category",
        "files",
        "--template",
        "single-file",
        "--output-root",
        dir,
      ]);
      expect(created.status, created.stderr).toBe(0);
      expect(created.stdout).toContain(
        "Nothing was added to the live registry",
      );
      const generatedTool = readFileSync(
        join(dir, "packages/tool-registry/generated/sample_draft_tool.ts"),
        "utf8",
      );
      expect(generatedTool).toContain('id: "sample_draft_tool"');
      expect(generatedTool).toContain('slug: "sample-draft-tool"');
      expect(generatedTool).toContain('category: "files"');
      expect(generatedTool).toContain("NOT_IMPLEMENTED");
      expect(
        existsSync(
          join(
            dir,
            "apps/web/components/tools/generated/sample_draft_tool.tsx",
          ),
        ),
      ).toBe(true);
      expect(
        existsSync(join(dir, "tests/generated/sample_draft_tool.test.ts")),
      ).toBe(true);
      expect(existsSync(join(dir, "docs/tools/sample_draft_tool.md"))).toBe(
        true,
      );
      expect(
        readFileSync(join(repoRoot, "packages/tool-registry/index.ts"), "utf8")
          .length,
      ).toBe(registryLengthBefore);

      // Existing generated files are protected unless --force is given.
      const duplicate = runGenerator([
        "--name",
        "Sample Draft Tool",
        "--category",
        "files",
        "--template",
        "single-file",
        "--output-root",
        dir,
      ]);
      expect(duplicate.status).toBe(1);
      expect(duplicate.stderr).toMatch(/Refusing to overwrite/i);

      // Dry run creates nothing.
      const dry = runGenerator([
        "--name",
        "Dry Run Tool",
        "--category",
        "pdf",
        "--template",
        "pdf",
        "--output-root",
        dir,
        "--dry-run",
      ]);
      expect(dry.status).toBe(0);
      expect(JSON.parse(dry.stdout).files).toContain(
        "packages/tool-registry/generated/dry_run_tool.ts",
      );
      expect(
        existsSync(
          join(dir, "packages/tool-registry/generated/dry_run_tool.ts"),
        ),
      ).toBe(false);

      // Validation failures.
      expect(
        runGenerator([
          "--name",
          "Bad Category Tool",
          "--category",
          "not-a-category",
          "--template",
          "single-file",
          "--output-root",
          dir,
        ]).status,
      ).toBe(1);
      expect(
        runGenerator([
          "--name",
          "Bad Template Tool",
          "--category",
          "files",
          "--template",
          "not-a-template",
          "--output-root",
          dir,
        ]).status,
      ).toBe(1);
      // Existing live registry id is rejected.
      expect(
        runGenerator([
          "--name",
          "Percentage Calculator",
          "--category",
          "calculators",
          "--template",
          "calculator",
          "--output-root",
          dir,
        ]).status,
      ).toBe(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("provides templates for every required tool family", () => {
    const required = [
      "calculator",
      "unit-converter",
      "text",
      "single-file",
      "multi-file",
      "file-conversion",
      "pdf",
      "image",
      "audio",
      "video",
      "data-processing",
      "developer",
      "generator",
      "visualization",
    ];
    for (const template of required) {
      const result = runGenerator([
        "--name",
        `Template ${template} check`,
        "--category",
        "files",
        "--template",
        template,
        "--dry-run",
      ]);
      expect(result.status, `${template}: ${result.stderr}`).toBe(0);
    }
  });
});

describe("Phase 2 CLI and MCP compatibility with new engines", () => {
  it("runs a new processing tool through the CLI using shared runtime and engines", () => {
    const result = spawnSync(
      process.execPath,
      [
        join(repoRoot, "packages/cli/index.ts"),
        "tools",
        "execute",
        "csv_to_json",
      ],
      {
        input: JSON.stringify({
          text: "name,score\nAda,36\nLin,37",
          delimiter: "auto",
          header: "yes",
          typing: "strings",
        }),
        encoding: "utf8",
        cwd: repoRoot,
      },
    );
    expect(result.status, result.stderr).toBe(0);
    const parsed = JSON.parse(result.stdout) as {
      state: string;
      output: { json: string; rowCount: number; columns: string[] };
    };
    expect(parsed.state).toBe("completed");
    expect(parsed.output.rowCount).toBe(2);
    expect(parsed.output.columns).toEqual(["name", "score"]);
    expect(JSON.parse(parsed.output.json)).toEqual([
      { name: "Ada", score: "36" },
      { name: "Lin", score: "37" },
    ]);
  });
});
