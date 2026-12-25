import type { PickedFile } from "@/components/processing/file-selection";
import type { ClientTool } from "@/lib/client-tool";
import type { Values } from "@/lib/pdf-fields";
import { webFiles } from "@/lib/processing-files";
import { execute } from "@utilora/tool-runtime";
import type { Output } from "./result";

export const readable = (toolId: string, message: string, code: string) =>
  code === "TIMEOUT"
    ? "This took too long and was stopped. Try fewer pages or a lower resolution."
    : code === "OUTPUT_LIMIT"
      ? "The result is too large. Try fewer pages."
      : code === "INPUT_LIMIT"
        ? "These files are too large together. Remove one and try again."
        : toolId === "pdf_unlock" && /password/i.test(message)
          ? "That password does not open this PDF."
          : message || "That did not work. Check the options and try again.";

/** What the options on the page mean to the tool. Page-only state is dropped. */
export function toInputs(
  tool: ClientTool,
  values: Values,
  skip: (key: string) => boolean = () => false,
): Values {
  const known = new Set(tool.fields.map((field) => field.key));
  const inputs: Values = {};
  for (const [key, value] of Object.entries(values)) {
    if (!known.has(key) || value === undefined || skip(key)) continue;
    if (["plan", "basePlan"].includes(key) && !value) continue;
    inputs[key] =
      key === "imagesPerPage"
        ? Number(value)
        : /Date$/.test(key) && value
          ? new Date(String(value)).toISOString()
          : value;
  }
  return inputs;
}

/** Runs a tool in this tab. Null means it was cancelled. */
export async function runTool(
  tool: ClientTool,
  inputs: Values,
  /** The one file the result belongs to, which also names it. */
  source: PickedFile | null,
  options: { signal: AbortSignal; onProgress?: (value: number) => void },
): Promise<Output | null> {
  // The page keeps the result itself, so temporary copies go after each run.
  // Otherwise a few large results in a row would fill the storage quota.
  const written: string[] = [];
  const store = webFiles.executionFiles();
  try {
    const outcome = await execute(tool.id, inputs, {
      environment: "browser",
      randomUUID: () => crypto.randomUUID(),
      signal: options.signal,
      files: {
        ...store,
        writeFile: async (bytes, meta) => {
          const handle = await store.writeFile!(bytes, meta);
          written.push(handle.fileId);
          return handle;
        },
      },
      onProgress: options.onProgress,
    });
    if (outcome.state === "cancelled") return null;
    if (outcome.state !== "completed")
      throw Object.assign(new Error(outcome.error.message), {
        code: outcome.error.code,
      });
    const data = outcome.output as Record<string, unknown>;
    let file: Output["file"] = null;
    if (typeof data.fileId === "string") {
      const stored = await webFiles.get(data.fileId);
      if (stored)
        file = {
          bytes: stored.bytes,
          mime: stored.mime,
          name: String(data.filename ?? stored.safeName),
        };
    } else if (Array.isArray(data.bytes))
      file = {
        bytes: Uint8Array.from(data.bytes as number[]),
        mime: String(data.mime),
        name: String(data.filename ?? "result"),
      };
    else if (tool.id === "pdf_to_text")
      file = {
        bytes: new TextEncoder().encode(String(data.text ?? "")),
        mime: "text/plain",
        name: "text.txt",
      };
    else if (tool.id === "pdf_page_previewer" && source) file = source;
    // The source name says more than "compressed.pdf".
    if (file && source && file !== source) {
      const stem = source.name.replace(/\.[^.]+$/, "");
      const type = file.name.split(".").at(-1)!;
      const same = source.name.toLowerCase().endsWith(`.${type}`);
      file.name =
        same || type === "zip" ? `${stem}-${file.name}` : `${stem}.${type}`;
    }
    return { data, file, ms: outcome.durationMs };
  } finally {
    void webFiles.deleteMany(written);
  }
}
