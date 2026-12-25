import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { detectFileFormat } from "../packages/file-core/index.ts";
import {
  examplePdfBytes,
  examplePngBytes,
} from "../packages/tool-registry/fixtures.ts";
import {
  PDF_WORKFLOWS,
  REFERENCE_WORKFLOWS,
  pdfDocumentOptimizationWorkflow,
  pdfDocumentPreparationWorkflow,
  pdfImageDocumentWorkflow,
  pdfScannedDocumentWorkflow,
  pdfSecurePreparationWorkflow,
  runWorkflow,
  validateWorkflow,
} from "../packages/workflow-engine/index.ts";
import {
  extractPdfText,
  inspectPdfDocument,
  unlockPdf,
  validatePdfBytes,
} from "../packages/pdf-engine/index.ts";

type Stored = { bytes: Uint8Array; name: string; mime: string; format: string };

function createTestStore() {
  const files = new Map<string, Stored>();
  let counter = 0;
  const filesApi = {
    preferReferences: true,
    async readFile(id: string) {
      const file = files.get(id);
      if (!file)
        throw Object.assign(new Error("Temporary file is unavailable."), {
          code: "FILE_UNAVAILABLE",
        });
      return file.bytes;
    },
    async writeFile(bytes: Uint8Array, meta: { name: string; mime?: string }) {
      const id = `tmp_test_file_${++counter}`;
      const detected = detectFileFormat({
        bytes,
        name: meta.name,
        mime: meta.mime,
      });
      files.set(id, {
        bytes,
        name: meta.name,
        mime: detected.mime,
        format: detected.format,
      });
      return {
        fileId: id,
        name: meta.name,
        mime: detected.mime,
        size: bytes.length,
        format: detected.format,
      };
    },
    async cleanupExecutionFiles(ids: string[]) {
      for (const id of ids) files.delete(id);
    },
  };
  async function seed(bytes: Uint8Array, name: string, mime?: string) {
    return filesApi.writeFile(bytes, { name, mime });
  }
  return { files, filesApi, seed };
}

const runOptions = () => ({ environment: "node" as const, randomUUID });

describe("Phase 3 PDF workflows", () => {
  it("registers and validates five PDF workflows", () => {
    expect(PDF_WORKFLOWS).toHaveLength(5);
    expect(REFERENCE_WORKFLOWS).toHaveLength(34);
    for (const workflow of PDF_WORKFLOWS) {
      expect(() => validateWorkflow(workflow)).not.toThrow();
    }
  });

  it("runs document optimization: merge → compress → export", async () => {
    const store = createTestStore();
    const first = await store.seed(
      Uint8Array.from(examplePdfBytes),
      "first.pdf",
      "application/pdf",
    );
    const second = await store.seed(
      Uint8Array.from(examplePdfBytes),
      "second.pdf",
      "application/pdf",
    );
    const result = await runWorkflow(pdfDocumentOptimizationWorkflow, {
      ...runOptions(),
      inputs: {
        files: [
          { name: "first.pdf", fileId: first.fileId },
          { name: "second.pdf", fileId: second.fileId },
        ],
        preset: "balanced",
      },
      files: store.filesApi,
    });
    expect(result.state, JSON.stringify(result.stepResults)).toBe("completed");
    expect(result.outputs.filename).toBe("compressed.pdf");
    expect(result.outputs.pageCount).toBe(4);
    const output = store.files.get(result.outputs.fileId as string)!;
    expect((await inspectPdfDocument(output.bytes)).pageCount).toBe(4);
    expect(result.intermediateFileIds).toHaveLength(1);
    expect(store.files.has(result.intermediateFileIds[0]!)).toBe(false);
  });

  it("runs document preparation: organize → page numbers → watermark", async () => {
    const store = createTestStore();
    const seed = await store.seed(
      Uint8Array.from(examplePdfBytes),
      "source.pdf",
      "application/pdf",
    );
    const plan = JSON.stringify([
      { source: 0, page: 2, rotation: 90 },
      { source: 0, page: 1 },
    ]);
    const result = await runWorkflow(pdfDocumentPreparationWorkflow, {
      ...runOptions(),
      inputs: {
        fileId: seed.fileId,
        plan,
        watermarkText: "CONFIDENTIAL",
      },
      files: store.filesApi,
    });
    expect(result.state, JSON.stringify(result.stepResults)).toBe("completed");
    expect(result.outputs.filename).toBe("watermarked.pdf");
    expect(result.outputs.pageCount).toBe(2);
    expect(result.outputs.numberedPages).toBe(2);
    const output = store.files.get(result.outputs.fileId as string)!;
    const info = await inspectPdfDocument(output.bytes);
    expect(info.pageCount).toBe(2);
    expect(info.pages[0]!.rotation).toBe(90);
    const text = await extractPdfText(output.bytes, { separator: "none" });
    expect(text.text).toContain("CONFIDENTIAL");
    expect(text.text).toContain("1 of 2");
    expect(text.text).toContain("2 of 2");
    expect(result.intermediateFileIds.length).toBe(2);
    for (const id of result.intermediateFileIds)
      expect(store.files.has(id)).toBe(false);
  });

  it("runs image document creation: images → PDF → resize → compress", async () => {
    const store = createTestStore();
    const one = await store.seed(
      Uint8Array.from(examplePngBytes),
      "one.png",
      "image/png",
    );
    const two = await store.seed(
      Uint8Array.from(examplePngBytes),
      "two.png",
      "image/png",
    );
    const result = await runWorkflow(pdfImageDocumentWorkflow, {
      ...runOptions(),
      inputs: {
        files: [
          { name: "one.png", fileId: one.fileId },
          { name: "two.png", fileId: two.fileId },
        ],
      },
      files: store.filesApi,
    });
    expect(result.state, JSON.stringify(result.stepResults)).toBe("completed");
    expect(result.outputs.filename).toBe("compressed.pdf");
    expect(result.outputs.pageCount).toBe(2);
    const output = store.files.get(result.outputs.fileId as string)!;
    const info = await inspectPdfDocument(output.bytes);
    expect(info.pageCount).toBe(2);
    expect(info.pages[0]).toMatchObject({ width: 595.28, height: 841.89 });
    expect(result.intermediateFileIds.length).toBe(2);
  });

  it("runs scanned document processing: OCR → extract text → export", async () => {
    const store = createTestStore();
    const seed = await store.seed(
      Uint8Array.from(examplePdfBytes),
      "scan.pdf",
      "application/pdf",
    );
    const result = await runWorkflow(pdfScannedDocumentWorkflow, {
      ...runOptions(),
      inputs: { fileId: seed.fileId, pages: "1" },
      files: store.filesApi,
    });
    expect(result.state, JSON.stringify(result.stepResults)).toBe("completed");
    expect(result.outputs.filename).toBe("ocr-searchable.pdf");
    expect(String(result.outputs.text).toLowerCase()).toContain("page");
    const output = store.files.get(result.outputs.fileId as string)!;
    expect(output.format).toBe("pdf");
    const searchable = await extractPdfText(output.bytes, {
      separator: "none",
    });
    expect(searchable.text.toLowerCase()).toContain("page");
    expect(result.intermediateFileIds).toHaveLength(0);
  }, 60_000);

  it("runs secure document preparation: redact → metadata → protect", async () => {
    const store = createTestStore();
    const seed = await store.seed(
      Uint8Array.from(examplePdfBytes),
      "sensitive.pdf",
      "application/pdf",
    );
    const result = await runWorkflow(pdfSecurePreparationWorkflow, {
      ...runOptions(),
      inputs: {
        fileId: seed.fileId,
        regions: JSON.stringify([
          { page: 1, x: 0.05, y: 0.05, width: 0.6, height: 0.16 },
        ]),
        userPassword: "workflow-user-password",
        ownerPassword: "workflow-owner-password",
      },
      files: store.filesApi,
    });
    expect(result.state, JSON.stringify(result.stepResults)).toBe("completed");
    expect(result.outputs.filename).toBe("protected.pdf");
    expect(result.outputs.algorithm).toBe("AES-256");
    expect(result.outputs.redactedPages).toEqual([1]);
    const output = store.files.get(result.outputs.fileId as string)!;
    expect(() => validatePdfBytes(output.bytes)).toThrow(/password/i);
    const unlocked = await unlockPdf(output.bytes, {
      password: "workflow-user-password",
    });
    const info = await inspectPdfDocument(unlocked.bytes);
    expect(info.pageCount).toBe(2);
    expect(info.title).toBe("");
    const text = await extractPdfText(unlocked.bytes, { separator: "none" });
    expect(text.text).toBe("");
    expect(result.intermediateFileIds.length).toBe(2);
    for (const id of result.intermediateFileIds)
      expect(store.files.has(id)).toBe(false);
  }, 60_000);
});
