import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  exampleExifJpegBytes,
  exampleJpegBytes,
  examplePngBytes,
} from "../packages/tool-registry/fixtures.ts";
import * as E from "../packages/image-engine/index.ts";
import { inspectZip } from "../packages/archive-engine/index.ts";

const CLI = fileURLToPath(new URL("../packages/cli/index.ts", import.meta.url));

function runCli(args: string[]) {
  return spawnSync(process.execPath, [CLI, ...args], {
    encoding: "utf8",
    cwd: process.cwd(),
  });
}

async function readOutput(path: string) {
  return new Uint8Array(await readFile(path));
}

describe("Phase 4 CLI image commands", () => {
  it("resizes, compresses, converts, crops, rotates, flips and strips metadata locally", async () => {
    const dir = await mkdtemp(join(tmpdir(), "utilora-cli-image-"));
    try {
      const png = join(dir, "photo.png");
      const jpg = join(dir, "photo.jpg");
      const exifJpg = join(dir, "private.jpg");
      await writeFile(png, Uint8Array.from(examplePngBytes));
      await writeFile(jpg, Uint8Array.from(exampleJpegBytes));
      await writeFile(exifJpg, Uint8Array.from(exampleExifJpegBytes));

      const resizedPath = join(dir, "resized.png");
      const resized = runCli([
        "image",
        "resize",
        png,
        "--width",
        "4",
        "--height",
        "4",
        "--output",
        resizedPath,
      ]);
      expect(resized.status, resized.stderr).toBe(0);
      const resizedSummary = JSON.parse(resized.stdout);
      expect(resizedSummary).toMatchObject({
        format: "png",
        width: 4,
        height: 4,
        output: resizedPath,
      });
      expect(E.inspectImage(await readOutput(resizedPath))).toMatchObject({
        format: "png",
        width: 4,
        height: 4,
      });

      const compressedPath = join(dir, "compressed.jpg");
      const compressed = runCli([
        "image",
        "compress",
        jpg,
        "--quality",
        "40",
        "--output",
        compressedPath,
      ]);
      expect(compressed.status, compressed.stderr).toBe(0);
      const compressedSummary = JSON.parse(compressed.stdout);
      expect(compressedSummary.format).toBe("jpeg");
      expect(compressedSummary.resultSize).toBeLessThanOrEqual(
        exampleJpegBytes.length,
      );
      expect(E.inspectImage(await readOutput(compressedPath)).format).toBe(
        "jpeg",
      );

      const webpPath = join(dir, "converted.webp");
      const converted = runCli([
        "image",
        "convert",
        png,
        "--format",
        "webp",
        "--quality",
        "80",
        "--output",
        webpPath,
      ]);
      expect(converted.status, converted.stderr).toBe(0);
      expect(E.inspectImage(await readOutput(webpPath)).format).toBe("webp");

      const croppedPath = join(dir, "cropped.png");
      const cropped = runCli([
        "image",
        "crop",
        png,
        "--x",
        "0",
        "--y",
        "0",
        "--width",
        "1",
        "--height",
        "1",
        "--output",
        croppedPath,
      ]);
      expect(cropped.status, cropped.stderr).toBe(0);
      expect(E.inspectImage(await readOutput(croppedPath))).toMatchObject({
        width: 1,
        height: 1,
      });

      const rotatedPath = join(dir, "rotated.png");
      const rotated = runCli([
        "image",
        "rotate",
        png,
        "--degrees",
        "90",
        "--output",
        rotatedPath,
      ]);
      expect(rotated.status, rotated.stderr).toBe(0);
      expect(E.inspectImage(await readOutput(rotatedPath))).toMatchObject({
        width: 2,
        height: 2,
      });

      const flippedPath = join(dir, "flipped.png");
      const flipped = runCli([
        "image",
        "flip",
        png,
        "--direction",
        "horizontal",
        "--output",
        flippedPath,
      ]);
      expect(flipped.status, flipped.stderr).toBe(0);
      expect(E.inspectImage(await readOutput(flippedPath)).format).toBe("png");

      const cleanedPath = join(dir, "cleaned.jpg");
      const cleaned = runCli([
        "image",
        "remove-metadata",
        exifJpg,
        "--output",
        cleanedPath,
      ]);
      expect(cleaned.status, cleaned.stderr).toBe(0);
      const cleanedSummary = JSON.parse(cleaned.stdout);
      expect(cleanedSummary).toMatchObject({
        format: "jpeg",
        method: "lossless-container",
      });
      expect(
        E.readImageMetadata(await readOutput(cleanedPath)).exif.present,
      ).toBe(false);

      const palette = runCli(["image", "palette", png, "--count", "3"]);
      expect(palette.status, palette.stderr).toBe(0);
      const paletteOutput = JSON.parse(palette.stdout);
      expect(Array.isArray(paletteOutput.palette)).toBe(true);
      expect(paletteOutput.css).toContain("--palette-1");
      expect(paletteOutput.palette.length).toBeLessThanOrEqual(3);

      // Overwrite protection and --force.
      const overwrite = runCli([
        "image",
        "resize",
        png,
        "--width",
        "3",
        "--output",
        resizedPath,
      ]);
      expect(overwrite.status).toBe(1);
      expect(JSON.parse(overwrite.stderr).error.code).toBe("OUTPUT_EXISTS");
      const forced = runCli([
        "image",
        "resize",
        png,
        "--width",
        "3",
        "--output",
        resizedPath,
        "--force",
      ]);
      expect(forced.status, forced.stderr).toBe(0);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }, 30_000);

  it("batch-resizes a directory into a ZIP and reports empty directories", async () => {
    const dir = await mkdtemp(join(tmpdir(), "utilora-cli-batch-"));
    try {
      const inputDir = join(dir, "images");
      await mkdir(inputDir);
      await writeFile(
        join(inputDir, "a.png"),
        Uint8Array.from(examplePngBytes),
      );
      await writeFile(
        join(inputDir, "b.jpg"),
        Uint8Array.from(exampleJpegBytes),
      );
      const zipPath = join(dir, "resized.zip");
      const batch = runCli([
        "image",
        "batch-resize",
        inputDir,
        "--width",
        "64",
        "--output",
        zipPath,
      ]);
      expect(batch.status, batch.stderr).toBe(0);
      const summary = JSON.parse(batch.stdout);
      expect(summary.entryCount).toBe(2);
      const zip = inspectZip(await readOutput(zipPath));
      expect(zip.valid).toBe(true);
      expect(zip.entries.map((entry) => entry.name).sort()).toEqual([
        "a-resized.png",
        "b-resized.jpg",
      ]);

      const emptyDir = join(dir, "empty");
      await mkdir(emptyDir);
      const empty = runCli([
        "image",
        "batch-resize",
        emptyDir,
        "--width",
        "64",
      ]);
      expect(empty.status).toBe(1);
      expect(JSON.parse(empty.stderr).error.code).toBe("NO_INPUT_FILES");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
