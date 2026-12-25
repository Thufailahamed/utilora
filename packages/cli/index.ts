#!/usr/bin/env node
import {
  searchTemplates,
  templateSchema,
} from "@utilora/tool-registry/templates";
import { Command } from "commander";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readFile, readdir, stat, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { randomUUID } from "node:crypto";
import {
  registry,
  getTool,
  metadata,
  searchTools,
} from "@utilora/tool-registry";
import { execute } from "@utilora/tool-runtime";
import { UtiloraClient } from "@utilora/sdk-typescript";
const program = new Command().name("utilora");
const tools = program.command("tools");
const print = (v: unknown) => console.log(JSON.stringify(v, null, 2));
const templates = program.command("templates");
templates
  .command("search [query]")
  .action((q = "") => print(searchTemplates(q)));
templates.command("schema <id>").action((id) => {
  const schema = templateSchema(id);
  if (!schema) throw Error("Unknown template");
  print(schema);
});
const client = () =>
  new UtiloraClient(
    process.env.UTILORA_API_URL ?? "http://localhost:8787",
    process.env.UTILORA_API_KEY,
  );
tools.command("list").action(() => print(registry.map(metadata)));
tools
  .command("search <query>")
  .action((q) => print(searchTools(q, "cli").map(metadata)));
tools.command("describe <id>").action((id) => {
  const t = getTool(id);
  if (!t) throw Error("Tool unavailable");
  print(metadata(t));
});
tools
  .command("execute <id>")
  .option("--input <file>", "JSON file")
  .option("--remote", "Remote execution")
  .action(async (id, opts) => {
    const raw = opts.input
      ? await readFile(opts.input, "utf8")
      : await new Promise<string>((resolve, reject) => {
          let data = "";
          process.stdin.setEncoding("utf8");
          process.stdin.on("data", (v) => {
            data += v;
            if (data.length > 4_000_000)
              reject(Error("Input exceeds size limit"));
          });
          process.stdin.on("end", () => resolve(data));
          process.stdin.on("error", reject);
        });
    const input = JSON.parse(raw);
    const result = opts.remote
      ? await client().execute(id, input)
      : await execute(id, input, { environment: "node", randomUUID });
    print(result);
    if (result.state !== "completed") process.exitCode = 1;
  });

async function readInputBytes(path: string) {
  const info = await stat(path);
  if (!info.isFile())
    throw Object.assign(new Error(`“${path}” is not a file.`), {
      code: "INVALID_INPUT",
    });
  if (info.size > 16 * 1024 * 1024)
    throw Object.assign(
      new Error(`“${path}” exceeds the 16 MB local file limit.`),
      { code: "PDF_TOO_LARGE" },
    );
  return new Uint8Array(await readFile(path));
}

function outputBytes(output: Record<string, unknown>) {
  if (output.bytes instanceof Uint8Array) return output.bytes;
  if (Array.isArray(output.bytes))
    return Uint8Array.from(output.bytes as number[]);
  throw Object.assign(
    new Error("The tool completed without a binary file output."),
    { code: "OUTPUT_MISSING" },
  );
}

async function runLocalTool(id: string, input: Record<string, unknown>) {
  const result = await execute(id, input, {
    environment: "node",
    randomUUID,
  });
  if (result.state !== "completed")
    throw Object.assign(new Error(result.error.message), {
      code: result.error.code,
    });
  return result.output as Record<string, unknown>;
}

async function writeOutputFile(
  path: string,
  data: Uint8Array | string,
  force?: boolean,
) {
  const bytes =
    typeof data === "string" ? new TextEncoder().encode(data) : data;
  try {
    await writeFile(path, bytes, { flag: force ? "w" : "wx" });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "EEXIST"
    )
      throw Object.assign(
        new Error(`“${path}” already exists. Pass --force to overwrite it.`),
        { code: "OUTPUT_EXISTS" },
      );
    throw error;
  }
  return bytes.length;
}

const pdf = program.command("pdf").description("Local-first PDF tools");

pdf
  .command("merge <files...>")
  .description("Merge PDF files in order")
  .option("-o, --output <path>", "Output PDF path", "merged.pdf")
  .option("--force", "Overwrite an existing output file")
  .action(
    async (files: string[], opts: { output: string; force?: boolean }) => {
      if (files.length < 2)
        throw Object.assign(
          new Error("Choose at least two PDF files to merge."),
          { code: "INVALID_MERGE" },
        );
      const entries = [];
      for (const file of files)
        entries.push({
          name: basename(file),
          bytes: await readInputBytes(file),
        });
      const output = await runLocalTool("pdf_merge", { files: entries });
      const written = await writeOutputFile(
        opts.output,
        outputBytes(output),
        opts.force,
      );
      print({
        output: opts.output,
        pageCount: output.pageCount,
        sourceCount: output.sourceCount,
        originalSize: output.originalSize,
        resultSize: written,
      });
    },
  );

pdf
  .command("split <input>")
  .description("Split a PDF into ranges, individual pages or fixed intervals")
  .option(
    "--mode <mode>",
    "ranges | individual | fixed | odd-even | selected",
    "ranges",
  )
  .option(
    "--pages <spec>",
    "Page ranges (for ranges mode comma separates groups unless ; is used)",
  )
  .option("--interval <count>", "Pages per file for fixed mode", "2")
  .option("-o, --output <path>", "Output PDF or ZIP path")
  .option("--force", "Overwrite an existing output file")
  .action(
    async (
      inputPath: string,
      opts: {
        mode: string;
        pages?: string;
        interval: string;
        output?: string;
        force?: boolean;
      },
    ) => {
      const bytes = await readInputBytes(inputPath);
      const mode = opts.mode;
      if (
        !["ranges", "individual", "fixed", "odd-even", "selected"].includes(
          mode,
        )
      )
        throw Object.assign(new Error("Unknown split mode."), {
          code: "INVALID_INPUT",
        });
      let ranges = opts.pages ?? "";
      let selectedPages = "";
      if (mode === "ranges") {
        if (!ranges.trim())
          throw Object.assign(
            new Error(
              "Enter --pages for ranges mode, for example '1-3;4-6' or '1-5,6-10'.",
            ),
            { code: "INVALID_PAGE_RANGE" },
          );
        if (!ranges.includes(";"))
          ranges = ranges
            .split(",")
            .map((part) => part.trim())
            .join(";");
      }
      if (mode === "selected") selectedPages = opts.pages ?? "";
      const output = await runLocalTool("pdf_split", {
        bytes,
        mode,
        ranges: ranges || "1-1",
        interval: Math.max(1, Number(opts.interval) || 2),
        selectedPages,
        filenamePattern: "part-{index}",
      });
      const binary = outputBytes(output);
      const isZip = output.format === "zip";
      const destination =
        opts.output ?? (isZip ? "split-output.zip" : "split-output.pdf");
      const written = await writeOutputFile(destination, binary, opts.force);
      print({
        output: destination,
        format: output.format,
        fileCount: output.fileCount,
        pageCount: output.pageCount,
        groups: output.groups,
        uncoveredPages: output.uncoveredPages,
        resultSize: written,
      });
    },
  );

pdf
  .command("rotate <input>")
  .description("Rotate selected PDF pages clockwise")
  .option("--degrees <degrees>", "90, 180 or 270", "90")
  .option("--pages <spec>", "Pages to rotate, e.g. all, 1, 2-4", "all")
  .option("-o, --output <path>", "Output PDF path", "rotated.pdf")
  .option("--force", "Overwrite an existing output file")
  .action(
    async (
      inputPath: string,
      opts: { degrees: string; pages: string; output: string; force?: boolean },
    ) => {
      if (!["90", "180", "270"].includes(opts.degrees))
        throw Object.assign(new Error("--degrees must be 90, 180 or 270."), {
          code: "INVALID_ROTATION",
        });
      const output = await runLocalTool("pdf_page_rotator", {
        bytes: await readInputBytes(inputPath),
        pages: opts.pages,
        degrees: opts.degrees,
      });
      const written = await writeOutputFile(
        opts.output,
        outputBytes(output),
        opts.force,
      );
      print({
        output: opts.output,
        pageCount: output.pageCount,
        pages: output.pages,
        degrees: output.degrees,
        resultSize: written,
      });
    },
  );

pdf
  .command("compress <input>")
  .description("Compress a PDF with image optimization presets")
  .option(
    "-q, --quality <value>",
    "low | balanced | high or a JPEG quality 10-100",
    "balanced",
  )
  .option("--strip-metadata", "Remove document metadata")
  .option("-o, --output <path>", "Output PDF path", "compressed.pdf")
  .option("--force", "Overwrite an existing output file")
  .action(
    async (
      inputPath: string,
      opts: {
        quality: string;
        stripMetadata?: boolean;
        output: string;
        force?: boolean;
      },
    ) => {
      const qualityValue = opts.quality.toLowerCase();
      let preset: "low" | "balanced" | "high" | "custom" = "balanced";
      let quality = 75;
      if (["low", "balanced", "high"].includes(qualityValue))
        preset = qualityValue as "low" | "balanced" | "high";
      else {
        quality = Number(qualityValue);
        if (!Number.isFinite(quality) || quality < 10 || quality > 100)
          throw Object.assign(
            new Error(
              "--quality must be low, balanced, high or a number from 10 to 100.",
            ),
            { code: "INVALID_INPUT" },
          );
        preset = "custom";
      }
      const output = await runLocalTool("pdf_compress", {
        bytes: await readInputBytes(inputPath),
        preset,
        quality,
        maxDimension: 2000,
        stripMetadata: opts.stripMetadata ? "yes" : "no",
        rasterize: "no",
        dpi: 120,
      });
      const written = await writeOutputFile(
        opts.output,
        outputBytes(output),
        opts.force,
      );
      print({
        output: opts.output,
        preset: output.preset,
        strategy: output.strategy,
        originalSize: output.originalSize,
        resultSize: output.resultSize,
        bytesWritten: written,
        savedBytes: output.savedBytes,
        keptOriginal: output.keptOriginal,
        imagesOptimized: output.imagesOptimized,
        warnings: output.warnings,
      });
    },
  );

pdf
  .command("info <input>")
  .description(
    "Inspect PDF metadata, pages, forms, annotations, fonts and images",
  )
  .action(async (inputPath: string) => {
    const output = await runLocalTool("pdf_inspector", {
      bytes: await readInputBytes(inputPath),
      filename: basename(inputPath),
    });
    print(output);
  });

pdf
  .command("extract-text <input>")
  .description("Extract text from a PDF")
  .option("--pages <spec>", "Pages to extract, e.g. all, 1, 2-4", "all")
  .option("-o, --output <path>", "Optional TXT output path")
  .option("--force", "Overwrite an existing output file")
  .action(
    async (
      inputPath: string,
      opts: { pages: string; output?: string; force?: boolean },
    ) => {
      const output = await runLocalTool("pdf_to_text", {
        bytes: await readInputBytes(inputPath),
        pages: opts.pages,
        separator: "markers",
      });
      const text = String(output.text ?? "");
      if (opts.output) {
        const written = await writeOutputFile(
          opts.output,
          `${text}\n`,
          opts.force,
        );
        print({
          output: opts.output,
          pageCount: output.pageCount,
          extractedPages: output.extractedPages,
          totalChars: output.totalChars,
          likelyScanned: output.likelyScanned,
          bytesWritten: written,
          warnings: output.warnings,
        });
      } else {
        print(output);
      }
    },
  );

const image = program
  .command("image")
  .description(
    "Local-first image tools (all processing happens on this machine)",
  );

function imageExt(format: unknown) {
  const value = String(format ?? "png");
  return value === "jpeg" ? "jpg" : value;
}

function imageOutputName(
  inputPath: string,
  explicit: string | undefined,
  suffix: string,
  format: unknown,
) {
  if (explicit) return explicit;
  const base = basename(inputPath).replace(/\.[^.]+$/, "");
  return `${base}-${suffix}.${imageExt(format)}`;
}

async function runImageCommand(
  toolId: string,
  inputPath: string,
  input: Record<string, unknown>,
  opts: { output?: string; force?: boolean },
  suffix: string,
  extra: Record<string, unknown> = {},
) {
  const bytes = await readInputBytes(inputPath);
  const output = await runLocalTool(toolId, { ...input, bytes });
  const path = imageOutputName(
    inputPath,
    opts.output,
    suffix,
    output.format ?? input.format,
  );
  const written = await writeOutputFile(path, outputBytes(output), opts.force);
  const { bytes: _binary, ...summary } = output;
  void _binary;
  print({
    output: path,
    ...summary,
    resultSize: written,
    ...extra,
  });
}

image
  .command("resize <input>")
  .description("Resize an image locally by width, height or scale")
  .requiredOption("--width <px>", "Target width in pixels")
  .option("--height <px>", "Target height in pixels", "0")
  .option("--fit <mode>", "stretch | contain | cover", "stretch")
  .option("--format <format>", "auto | png | jpeg | webp", "auto")
  .option("--quality <n>", "Quality 1-100", "90")
  .option("-o, --output <path>", "Output image path")
  .option("--force", "Overwrite an existing output file")
  .action(
    async (
      inputPath: string,
      opts: {
        width: string;
        height: string;
        fit: string;
        format: string;
        quality: string;
        output?: string;
        force?: boolean;
      },
    ) => {
      await runImageCommand(
        "image_resizer",
        inputPath,
        {
          width: Number(opts.width),
          height: Number(opts.height),
          scale: 0,
          fit: opts.fit,
          format: opts.format,
          quality: Number(opts.quality),
        },
        opts,
        "resized",
      );
    },
  );

image
  .command("compress <input>")
  .description("Compress an image locally with quality/format controls")
  .option("--quality <n>", "Quality 1-100", "80")
  .option("--format <format>", "auto | jpeg | png | webp | avif", "auto")
  .option("--max-width <px>", "Maximum width (0 = keep)", "0")
  .option("--max-height <px>", "Maximum height (0 = keep)", "0")
  .option("-o, --output <path>", "Output image path")
  .option("--force", "Overwrite an existing output file")
  .action(
    async (
      inputPath: string,
      opts: {
        quality: string;
        format: string;
        maxWidth: string;
        maxHeight: string;
        output?: string;
        force?: boolean;
      },
    ) => {
      await runImageCommand(
        "image_compressor",
        inputPath,
        {
          quality: Number(opts.quality),
          format: opts.format,
          maxWidth: Number(opts.maxWidth),
          maxHeight: Number(opts.maxHeight),
        },
        opts,
        "compressed",
      );
    },
  );

image
  .command("convert <input>")
  .description("Convert an image to PNG, JPG, WebP, AVIF, BMP or GIF")
  .requiredOption("--format <format>", "png | jpeg | webp | avif | bmp | gif")
  .option("--quality <n>", "Quality 1-100", "88")
  .option("--background <hex>", "Background for JPEG flattening", "#ffffff")
  .option("-o, --output <path>", "Output image path")
  .option("--force", "Overwrite an existing output file")
  .action(
    async (
      inputPath: string,
      opts: {
        format: string;
        quality: string;
        background: string;
        output?: string;
        force?: boolean;
      },
    ) => {
      await runImageCommand(
        "image_converter",
        inputPath,
        {
          format: opts.format,
          quality: Number(opts.quality),
          background: opts.background,
        },
        opts,
        "converted",
      );
    },
  );

image
  .command("crop <input>")
  .description("Crop an image to a pixel rectangle")
  .option("--x <px>", "Left offset", "0")
  .option("--y <px>", "Top offset", "0")
  .requiredOption("--width <px>", "Crop width in pixels")
  .requiredOption("--height <px>", "Crop height in pixels")
  .option("--format <format>", "auto | png | jpeg | webp", "auto")
  .option("-o, --output <path>", "Output image path")
  .option("--force", "Overwrite an existing output file")
  .action(
    async (
      inputPath: string,
      opts: {
        x: string;
        y: string;
        width: string;
        height: string;
        format: string;
        output?: string;
        force?: boolean;
      },
    ) => {
      await runImageCommand(
        "image_cropper",
        inputPath,
        {
          x: Number(opts.x),
          y: Number(opts.y),
          width: Number(opts.width),
          height: Number(opts.height),
          format: opts.format,
        },
        opts,
        "cropped",
      );
    },
  );

image
  .command("rotate <input>")
  .description("Rotate an image 90, 180 or 270 degrees clockwise")
  .requiredOption("--degrees <deg>", "90 | 180 | 270")
  .option("-o, --output <path>", "Output image path")
  .option("--force", "Overwrite an existing output file")
  .action(
    async (
      inputPath: string,
      opts: { degrees: string; output?: string; force?: boolean },
    ) => {
      await runImageCommand(
        "image_rotate",
        inputPath,
        { degrees: opts.degrees },
        opts,
        "rotated",
      );
    },
  );

image
  .command("flip <input>")
  .description("Flip an image horizontally or vertically")
  .option("--direction <dir>", "horizontal | vertical", "horizontal")
  .option("-o, --output <path>", "Output image path")
  .option("--force", "Overwrite an existing output file")
  .action(
    async (
      inputPath: string,
      opts: { direction: string; output?: string; force?: boolean },
    ) => {
      await runImageCommand(
        "image_flip",
        inputPath,
        { direction: opts.direction },
        opts,
        "flipped",
      );
    },
  );

image
  .command("remove-metadata <input>")
  .description("Remove EXIF, GPS, XMP, IPTC and comments from an image")
  .option("-o, --output <path>", "Output image path")
  .option("--force", "Overwrite an existing output file")
  .action(
    async (inputPath: string, opts: { output?: string; force?: boolean }) => {
      await runImageCommand(
        "image_remove_metadata",
        inputPath,
        { keepColorProfile: false, reencode: false, quality: 92 },
        opts,
        "metadata-removed",
      );
    },
  );

image
  .command("palette <input>")
  .description("Extract a dominant color palette as JSON and CSS")
  .option("--count <n>", "Palette colors 2-12", "6")
  .action(async (inputPath: string, opts: { count: string }) => {
    const output = await runLocalTool("image_palette", {
      bytes: await readInputBytes(inputPath),
      count: Number(opts.count),
      ignoreTransparent: true,
      alphaThreshold: 16,
    });
    print({
      format: output.format,
      width: output.width,
      height: output.height,
      palette: output.palette,
      css: output.css,
    });
  });

image
  .command("batch-resize <directory>")
  .description("Batch-resize the images in a directory and save a ZIP")
  .requiredOption("--width <px>", "Target width in pixels")
  .option("--height <px>", "Target height in pixels", "0")
  .option("--fit <mode>", "stretch | contain | cover", "stretch")
  .option("--format <format>", "auto | png | jpeg | webp", "auto")
  .option("-o, --output <zip>", "Output ZIP path", "resized-images.zip")
  .option("--force", "Overwrite an existing output file")
  .action(
    async (
      directory: string,
      opts: {
        width: string;
        height: string;
        fit: string;
        format: string;
        output: string;
        force?: boolean;
      },
    ) => {
      const entries = await readdir(directory, { withFileTypes: true });
      const imageFiles = entries
        .filter(
          (entry) =>
            entry.isFile() &&
            /\.(png|jpe?g|webp|gif|bmp|tiff?|avif)$/i.test(entry.name),
        )
        .map((entry) => entry.name)
        .sort();
      if (!imageFiles.length)
        throw Object.assign(
          new Error("No supported image files were found in that directory."),
          { code: "NO_INPUT_FILES" },
        );
      if (imageFiles.length > 20)
        throw Object.assign(
          new Error("Batch resize supports at most 20 images per run."),
          { code: "TOO_MANY_FILES" },
        );
      const files = [];
      for (const name of imageFiles)
        files.push({
          name,
          bytes: await readInputBytes(`${directory}/${name}`),
        });
      const output = await runLocalTool("bulk_image_resizer", {
        files,
        width: Number(opts.width),
        height: Number(opts.height),
        scale: 0,
        fit: opts.fit,
        format: opts.format,
        quality: 88,
      });
      const written = await writeOutputFile(
        opts.output,
        outputBytes(output),
        opts.force,
      );
      print({
        output: opts.output,
        entryCount: output.entryCount,
        failedCount: output.failedCount ?? 0,
        resultSize: written,
      });
    },
  );

program.command("usage").action(async () => print(await client().usage()));
program
  .command("mcp")
  .command("start")
  .action(async () => {
    const child = spawn(
      process.execPath,
      [
        fileURLToPath(
          new URL("../../apps/mcp-server/index.ts", import.meta.url),
        ),
      ],
      { stdio: "inherit" },
    );
    await new Promise<void>((resolve, reject) => {
      child.on("error", reject);
      child.on("exit", (code) => {
        process.exitCode = code ?? 1;
        resolve();
      });
    });
  });
try {
  await program.parseAsync();
} catch (error) {
  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as { code?: unknown }).code ?? "CLI_ERROR")
      : "CLI_ERROR";
  console.error(
    JSON.stringify({
      error: {
        code,
        message:
          error instanceof Error
            ? error.message
            : "Command failed. Check arguments and configuration.",
      },
    }),
  );
  process.exitCode = 1;
}
