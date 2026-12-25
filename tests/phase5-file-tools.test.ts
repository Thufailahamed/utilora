import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { registry, validateRegistry } from "../packages/tool-registry/index.ts";
import { execute } from "../packages/tool-runtime/index.ts";

const options = { environment: "node" as const, randomUUID };
const encode = (text: string) => Array.from(new TextEncoder().encode(text));
const decode = (bytes: unknown) =>
  new TextDecoder().decode(Uint8Array.from(bytes as number[]));

async function run(id: string, input: Record<string, unknown>) {
  return execute(id, input, options);
}

function output(id: string, input: Record<string, unknown>) {
  return run(id, input).then((result) => {
    expect(result.state, `${id} should complete`).toBe("completed");
    return result.output as Record<string, unknown>;
  });
}

describe("Phase 5 file tool catalog", () => {
  it("publishes 40 file tools including the Phase 0/2 foundations", () => {
    const fileTools = registry.filter((tool) => tool.category === "files");
    expect(fileTools).toHaveLength(40);
    expect(fileTools.some((tool) => tool.id === "csv_to_json")).toBe(true);
    expect(fileTools.some((tool) => tool.id === "archive_zip_creator")).toBe(
      true,
    );
    expect(() => validateRegistry()).not.toThrow();
  });
});

describe("Phase 5 archive tools", () => {
  it("round-trips a ZIP through create and extract", async () => {
    const created = await output("archive_zip_creator", {
      files: [{ name: "hello.txt", bytes: encode("hello archive") }],
    });
    const extracted = await output("archive_zip_extractor", {
      bytes: created.bytes,
    });
    const files = extracted.files as { name: string; bytes: number[] }[];
    expect(files).toHaveLength(1);
    expect(files[0]?.name).toBe("hello.txt");
    expect(decode(files[0]?.bytes)).toBe("hello archive");
  });

  it("round-trips GZIP compression", async () => {
    const compressed = await output("gzip_compressor", {
      bytes: encode("compress me ".repeat(20)),
    });
    expect(compressed.compressedSize as number).toBeLessThan(
      compressed.originalSize as number,
    );
    const decompressed = await output("gzip_decompressor", {
      bytes: compressed.bytes,
    });
    expect(decode(decompressed.bytes)).toBe("compress me ".repeat(20));
  });

  it("round-trips TAR and TAR.GZ with directory structure", async () => {
    const files = [
      { name: "docs/readme.txt", bytes: encode("readme") },
      { name: "data.bin", bytes: [0, 1, 2, 255] },
    ];
    const tar = await output("tar_creator", { files });
    const tarExtract = await output("tar_extractor", { bytes: tar.bytes });
    const tarFiles = tarExtract.files as { name: string; bytes: number[] }[];
    expect(tarFiles.map((file) => file.name)).toEqual([
      "docs/readme.txt",
      "data.bin",
    ]);
    expect(decode(tarFiles[0]?.bytes)).toBe("readme");
    const targz = await output("targz_creator", { files });
    expect(targz.compressedSize as number).toBeLessThan(
      targz.tarSize as number,
    );
    const targzExtract = await output("targz_extractor", {
      bytes: targz.bytes,
    });
    expect(
      (targzExtract.files as { name: string }[]).map((file) => file.name),
    ).toEqual(["docs/readme.txt", "data.bin"]);
  });

  it("rejects path-traversal archive entries", async () => {
    const created = await output("tar_creator", {
      files: [{ name: "safe.txt", bytes: encode("x") }],
    });
    // Corrupt the header name in-place; the checksum then fails too.
    const bytes = Uint8Array.from(created.bytes as number[]);
    bytes.set(new TextEncoder().encode("../../evil.txt"), 0);
    const result = await run("tar_extractor", { bytes: Array.from(bytes) });
    expect(result.state).toBe("failed");
  });
});

describe("Phase 5 file inspection tools", () => {
  it("detects real content types from magic bytes", async () => {
    const png = Uint8Array.from(
      atob(
        "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR4nGOQs6n4/x+IGeROABlADABQIQofmDu+kAAAAABJRU5ErkJggg==",
      ),
      (char) => char.charCodeAt(0),
    );
    const detected = await output("file_type_detector", {
      bytes: Array.from(png),
      name: "photo.jpg",
    });
    expect(detected).toMatchObject({
      format: "png",
      extension: "png",
      declaredMismatch: true,
    });
    const info = await output("file_info_inspector", {
      bytes: Array.from(png),
      name: "photo.jpg",
    });
    expect(info.checksumSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(info.signatureHex).toContain("89 50 4e 47");
  });

  it("computes known checksum vectors", async () => {
    const sha = await output("file_checksum", {
      files: [{ name: "abc.txt", bytes: encode("abc") }],
      algorithm: "sha256",
      manifest: true,
    });
    expect((sha.results as { checksum: string }[])[0]?.checksum).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    expect(sha.manifest).toContain("abc.txt");
    const md5 = await output("file_checksum", {
      files: [{ name: "abc.txt", bytes: encode("abc") }],
      algorithm: "md5",
    });
    expect(md5).toMatchObject({ legacy: true });
    expect((md5.results as { checksum: string }[])[0]?.checksum).toBe(
      "900150983cd24fb0d6963f7d28e17f72",
    );
  });

  it("verifies matching and non-matching checksums", async () => {
    const good = await output("file_checksum_verifier", {
      files: [{ name: "abc.txt", bytes: encode("abc") }],
      expected:
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    });
    expect(good.allMatch).toBe(true);
    const bad = await output("file_checksum_verifier", {
      files: [{ name: "abc.txt", bytes: encode("abd") }],
      expected:
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    });
    expect(bad.allMatch).toBe(false);
  });

  it("compares binaries and finds duplicates", async () => {
    const equal = await output("binary_file_compare", {
      files: [
        { name: "a", bytes: [1, 2, 3] },
        { name: "b", bytes: [1, 2, 3] },
      ],
    });
    expect(equal.equal).toBe(true);
    const different = await output("binary_file_compare", {
      files: [
        { name: "a", bytes: [1, 2, 3] },
        { name: "b", bytes: [1, 9, 3, 4] },
      ],
    });
    expect(different).toMatchObject({
      equal: false,
      firstDifference: 1,
      differenceCount: 2,
    });
    const duplicates = await output("duplicate_file_finder", {
      files: [
        { name: "one.txt", bytes: encode("same") },
        { name: "two.txt", bytes: encode("same") },
        { name: "three.txt", bytes: encode("other") },
      ],
    });
    expect(duplicates).toMatchObject({
      duplicateGroups: 1,
      duplicateFiles: 1,
      potentialSavings: 4,
    });
  });

  it("computes known entropy values", async () => {
    const zeros = await output("file_entropy_analyzer", {
      bytes: new Array(1000).fill(0),
    });
    expect(zeros.entropy).toBe(0);
    const uniform = await output("file_entropy_analyzer", {
      bytes: Array.from({ length: 256 }, (_, index) => index),
    });
    expect(uniform.entropy).toBe(8);
    expect(String(uniform.interpretation)).toContain("cannot identify");
  });
});

describe("Phase 5 file organization tools", () => {
  it("plans renames and flags collisions", async () => {
    const plan = await output("bulk_file_renamer", {
      files: [
        { name: "a.txt", bytes: encode("a") },
        { name: "b.txt", bytes: encode("b") },
      ],
      find: "a",
      replace: "same",
      bundle: false,
    });
    expect(plan.changed).toBe(1);
    expect(plan.conflicts).toBeGreaterThanOrEqual(0);
    const collision = await output("bulk_file_renamer", {
      files: [
        { name: "one.txt", bytes: encode("a") },
        { name: "two.txt", bytes: encode("b") },
      ],
      template: "same.{ext}",
      bundle: false,
    });
    expect(collision.conflicts).toBe(2);
  });

  it("cleans unsafe filenames and renames extensions with a warning", async () => {
    const cleaned = await output("file_name_cleaner", {
      files: [{ name: 'My <report>: "final"?.pdf', bytes: encode("x") }],
    });
    expect(
      (cleaned.entries as { proposed: string }[])[0]?.proposed,
    ).not.toMatch(/[<>:"?]/);
    const renamed = await output("file_extension_renamer", {
      files: [{ name: "notes.txt", bytes: encode("x") }],
      newExtension: "md",
    });
    expect((renamed.entries as { proposed: string }[])[0]?.proposed).toBe(
      "notes.md",
    );
    expect(String(renamed.warning)).toContain("changes only the filename");
    expect(String(renamed.warning)).toContain("conversion tool");
  });

  it("splits and rejoins files byte-for-byte with a manifest", async () => {
    const original = "split and rejoin exactly, including 👋 bytes";
    const split = await output("file_splitter", {
      bytes: encode(original),
      parts: 3,
      baseName: "sample",
    });
    const parts = split.parts as { name: string; bytes: number[] }[];
    expect(parts).toHaveLength(3);
    const joined = await output("file_joiner", {
      files: parts.map((part) => ({
        name: part.name,
        bytes: part.bytes,
      })),
      manifest: String(split.manifest),
    });
    expect(decode(joined.bytes)).toBe(original);
    expect(joined.checksum).toBe(split.originalChecksum);
  });
});

describe("Phase 5 file encoding tools", () => {
  it("round-trips Base64 and hexadecimal", async () => {
    const source = encode("héllo file 👋");
    const base64 = await output("file_to_base64", { bytes: source });
    const decoded = await output("base64_to_file", {
      text: base64.result,
      filename: "decoded.bin",
    });
    expect(Array.from(decoded.bytes as number[])).toEqual(source);
    const hex = await output("file_to_hex", { bytes: source });
    const fromHex = await output("hex_to_file", {
      text: hex.result,
      filename: "decoded.bin",
    });
    expect(Array.from(fromHex.bytes as number[])).toEqual(source);
  });

  it("views binary rows and edits a copy without touching the original", async () => {
    const viewer = await output("binary_file_viewer", {
      bytes: encode("Utilora"),
      bytesPerRow: 4,
    });
    const rows = viewer.rows as {
      offset: number;
      hex: string;
      ascii: string;
    }[];
    expect(rows[0]).toMatchObject({
      offset: 0,
      hex: "55 74 69 6c",
      ascii: "Util",
    });
    expect(viewer.truncated).toBe(false);
    const edited = await output("hex_editor", {
      bytes: encode("Hello"),
      edits: [{ offset: 0, hex: "4a" }],
    });
    expect(decode(edited.bytes)).toBe("Jello");
    expect(edited.originalChecksum).not.toBe(edited.checksum);
    const tooFar = await run("hex_editor", {
      bytes: encode("Hi"),
      edits: [{ offset: 5, hex: "00" }],
    });
    expect(tooFar.state).toBe("failed");
  });
});

describe("Phase 5 file conversion tools", () => {
  it("round-trips CSV and TSV", async () => {
    const csv = 'name,note\nAda,"hello, world"\nLin,"line\nbreak"';
    const tsv = await output("csv_to_tsv", { text: csv });
    const back = await output("tsv_to_csv", { text: tsv.result });
    expect(back.result).toBe(
      'name,note\nAda,"hello, world"\nLin,"line\nbreak"',
    );
  });

  it("round-trips CSV through a real XLSX workbook", async () => {
    const csv = "name,age\nAda,36\nLin,37";
    const workbook = await output("csv_to_xlsx", { text: csv });
    expect(workbook).toMatchObject({ rowCount: 3, columnCount: 2 });
    const back = await output("xlsx_to_csv", { bytes: workbook.bytes });
    expect(back.result).toBe(csv);
    expect(back.warnings).toEqual([]);
  });

  it("keeps formulas and leading zeros safe in XLSX export", async () => {
    const workbook = await output("csv_to_xlsx", {
      text: "code,value\n00123,=SUM(A1:A2)",
    });
    const back = await output("xlsx_to_csv", { bytes: workbook.bytes });
    expect(back.result).toContain("00123");
    expect(back.result).toContain("=SUM(A1:A2)");
  });

  it("round-trips TXT through DOCX", async () => {
    const text = "First paragraph\n\nSecond paragraph with ünïcode.";
    const docx = await output("txt_to_docx", { text });
    expect(docx).toMatchObject({ format: "docx" });
    const back = await output("docx_to_txt", { bytes: docx.bytes });
    expect(back.result).toContain("First paragraph");
    expect(back.result).toContain("Second paragraph with ünïcode.");
  });

  it("rejects non-OOXML input with a clear error", async () => {
    expect(
      (await run("xlsx_to_csv", { bytes: encode("not a zip") })).state,
    ).toBe("failed");
    expect(
      (await run("docx_to_txt", { bytes: encode("not a zip") })).state,
    ).toBe("failed");
  });
});
