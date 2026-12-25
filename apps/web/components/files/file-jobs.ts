import type { ReadFile } from "./file-read";
import { stemOf, textOf } from "./file-read";

export type Made = { name: string; bytes: Uint8Array; mime?: string };
export type Job = {
  id: string;
  label: string;
  /** What comes out, set small at the end of the row. */
  gives: string;
  toolId: string;
  run: () => Promise<Made[]>;
};

const encode = (text: string) => new TextEncoder().encode(text);

/** Runs a registry tool here, with its own checks and limits. */
async function run(toolId: string, input: Record<string, unknown>) {
  const { execute } = await import("@utilora/tool-runtime");
  const outcome = await execute(toolId, input, {
    environment: "browser",
    randomUUID: () => crypto.randomUUID(),
  });
  if (outcome.state !== "completed")
    throw new Error(
      "error" in outcome && outcome.error
        ? outcome.error.message
        : "The tool stopped before it was done.",
    );
  return outcome.output as Record<string, unknown>;
}
const bytesOf = (output: Record<string, unknown>) =>
  Uint8Array.from(output.bytes as ArrayLike<number>);

const archives = () => import("@utilora/archive-engine");

export async function unpack(file: ReadFile): Promise<Made[]> {
  const engine = await archives();
  if (file.format === "zip")
    return engine.extractZip(file.bytes, { allowNestedArchives: true }).files;
  if (file.format === "tar") return engine.extractTar(file.bytes).files;
  const { bytes } = engine.gunzipBytes(file.bytes);
  const inner = file.name.replace(/\.gz$/i, "").replace(/\.tgz$/i, ".tar");
  return [{ name: inner === file.name ? stemOf(file.name) : inner, bytes }];
}

export const zipped = async (files: Made[], name: string): Promise<Made> => ({
  name,
  bytes: (await archives()).createZip(files).bytes,
  mime: "application/zip",
});

/** What can be made from one file. */
export function jobsFor(file: ReadFile): Job[] {
  const stem = stemOf(file.name);
  const jobs: Job[] = [];
  const add = (
    toolId: string,
    label: string,
    gives: string,
    make: () => Promise<Made[]>,
  ) => jobs.push({ id: toolId, toolId, label, gives, run: make });

  if (file.kind === "archive")
    add(
      file.format === "zip"
        ? "archive_zip_extractor"
        : file.format === "tar"
          ? "tar_extractor"
          : "gzip_decompressor",
      file.format === "gzip" ? "Unpack it" : "Take everything out",
      file.format === "gzip" ? "1 file" : "Files",
      () => unpack(file),
    );
  if (file.format === "csv" || file.format === "tsv") {
    add("csv_to_xlsx", "Make an Excel file", ".xlsx", async () => [
      {
        name: `${stem}.xlsx`,
        bytes: bytesOf(
          await run("csv_to_xlsx", {
            text: textOf(file.bytes),
            inferTypes: true,
          }),
        ),
      },
    ]);
    add("csv_to_json", "Turn into JSON", ".json", async () => [
      {
        name: `${stem}.json`,
        bytes: encode(
          String(
            (
              await run("csv_to_json", {
                text: textOf(file.bytes),
                typing: "auto",
              })
            ).json,
          ),
        ),
      },
    ]);
  }
  if (file.kind === "json")
    add("json_to_csv", "Turn into a table", ".csv", async () => [
      {
        name: `${stem}.csv`,
        bytes: encode(
          String(
            (
              await run("json_to_csv", {
                text: textOf(file.bytes),
                flatten: "yes",
              })
            ).csv,
          ),
        ),
      },
    ]);
  if (file.kind === "sheet")
    add("xlsx_to_csv", "Take out the first sheet", ".csv", async () => [
      {
        name: `${stem}.csv`,
        bytes: encode(
          String((await run("xlsx_to_csv", { bytes: file.bytes })).result),
        ),
      },
    ]);
  if (file.kind === "document")
    add("docx_to_txt", "Take out the text", ".txt", async () => [
      {
        name: `${stem}.txt`,
        bytes: encode(
          String((await run("docx_to_txt", { bytes: file.bytes })).result),
        ),
      },
    ]);
  if (file.format === "txt")
    add("txt_to_docx", "Make a Word file", ".docx", async () => [
      {
        name: `${stem}.docx`,
        bytes: bytesOf(await run("txt_to_docx", { text: textOf(file.bytes) })),
      },
    ]);
  if (file.kind !== "archive") {
    add("archive_zip_creator", "Pack it", ".zip", async () => [
      await zipped([file], `${stem}.zip`),
    ]);
    add("gzip_compressor", "Pack for the web", ".gz", async () => [
      {
        name: `${file.name}.gz`,
        bytes: (await archives()).gzipBytes(file.bytes).bytes,
      },
    ]);
  }
  add("file_splitter", "Cut in two halves", "2 parts", async () => {
    const { splitBytes } = await import("@utilora/file-core");
    return splitBytes(file.bytes, { parts: 2 }).parts.map((part, i) => ({
      name: `${file.name}.${i + 1}`,
      bytes: part.bytes,
    }));
  });
  add("file_to_base64", "Write as Base64", ".txt", async () => {
    const { bytesToBase64 } = await import("@utilora/file-core");
    return [
      { name: `${file.name}.txt`, bytes: encode(bytesToBase64(file.bytes)) },
    ];
  });
  return jobs;
}

/** What can be made from several files together. */
export function jobsForAll(files: ReadFile[]): Job[] {
  return [
    {
      id: "all-zip",
      toolId: "archive_zip_creator",
      label: "Pack them all",
      gives: ".zip",
      run: async () => [await zipped(files, "files.zip")],
    },
    {
      id: "all-tar",
      toolId: "targz_creator",
      label: "Pack for Linux",
      gives: ".tar.gz",
      run: async () => [
        {
          name: "files.tar.gz",
          bytes: (await archives()).createTarGz(
            files.map(({ name, bytes }) => ({ name, bytes })),
          ).bytes,
        },
      ],
    },
    {
      id: "all-join",
      toolId: "file_joiner",
      label: "Join end to end",
      gives: "1 file",
      run: async () => {
        const { joinBytes } = await import("@utilora/file-core");
        return [
          {
            name: files[0]!.name.replace(/\.\d+$/, ""),
            bytes: joinBytes(files.map(({ name, bytes }) => ({ name, bytes })))
              .bytes,
          },
        ];
      },
    },
    {
      id: "all-sums",
      toolId: "file_checksum",
      label: "List every checksum",
      gives: ".txt",
      run: async () => [
        {
          name: "checksums.txt",
          bytes: encode(
            files.map((file) => `${file.sha256}  ${file.name}\n`).join(""),
          ),
        },
      ],
    },
  ];
}

export type Renamed = { original: string; proposed: string; status: string };

/** Works out new names. The files on disk are never touched. */
export async function planNames(
  files: ReadFile[],
  base: string,
): Promise<Renamed[]> {
  const output = await run("bulk_file_renamer", {
    files: files.map(({ name, bytes }) => ({ name, bytes })),
    template: `${base.replace(/[{}]/g, "")} {index}`,
    bundle: false,
    start: 1,
    padding: String(files.length).length,
  });
  return output.entries as Renamed[];
}
