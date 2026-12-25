import { describe, expect, it } from "vitest";
import { createHash, randomUUID } from "node:crypto";
import { detectFileFormat } from "../packages/file-core/index.ts";
import {
  examplePdfBytes,
  examplePngBytes,
} from "../packages/tool-registry/fixtures.ts";
import { execute } from "../packages/tool-runtime/index.ts";
import {
  findCompatibleTools,
  prepareTransferInput,
  transferFromFile,
} from "../packages/tool-transfer/index.ts";
import {
  imageOptimizeWorkflow,
  jsonChecksumWorkflow,
  pdfExtractRotateWorkflow,
  runWorkflow,
  validateWorkflow,
  fromStep,
  fromInput,
  literal,
  type WorkflowDefinition,
} from "../packages/workflow-engine/index.ts";
import { inspectImage } from "../packages/image-engine/index.ts";
import { inspectPdf } from "../packages/pdf-engine/index.ts";
import { inspectZip } from "../packages/archive-engine/index.ts";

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

const runOptions = (extra: Record<string, unknown> = {}) => ({
  environment: "node" as const,
  randomUUID,
  ...extra,
});

describe("Phase 2 workflow engine", () => {
  it("validates reference workflows and rejects cycles, unknown tools and bad mappings", () => {
    for (const workflow of [
      jsonChecksumWorkflow,
      imageOptimizeWorkflow,
      pdfExtractRotateWorkflow,
    ]) {
      const validation = validateWorkflow(workflow, { environment: "node" });
      expect(validation.errors, workflow.id).toEqual([]);
      expect(validation.valid).toBe(true);
    }

    const cyclic: WorkflowDefinition = {
      id: "cycle",
      name: "Cycle",
      steps: [
        {
          id: "a",
          toolId: "json_formatter",
          inputs: { text: fromStep("b", "result"), mode: literal("format") },
        },
        {
          id: "b",
          toolId: "json_formatter",
          inputs: { text: fromStep("a", "result"), mode: literal("format") },
        },
      ],
    };
    const cycleValidation = validateWorkflow(cyclic, { environment: "node" });
    expect(cycleValidation.valid).toBe(false);
    expect(cycleValidation.errors.join(" ")).toMatch(/circular/i);

    const bad: WorkflowDefinition = {
      id: "bad",
      name: "Bad mapping",
      steps: [
        {
          id: "format",
          toolId: "json_formatter",
          inputs: { text: fromInput("text"), mode: literal("format") },
        },
        {
          id: "hash",
          toolId: "sha256_checksum",
          inputs: { text: fromStep("format", "notARealPath") },
        },
        { id: "unknown", toolId: "does_not_exist", inputs: {} },
      ],
      outputs: { missing: fromStep("nope", "result") },
      budget: { maxSteps: 1, maxParallel: 99 },
    };
    const badValidation = validateWorkflow(bad, { environment: "node" });
    expect(badValidation.valid).toBe(false);
    expect(badValidation.errors.join(" ")).toMatch(/missing output/i);
    expect(badValidation.errors.join(" ")).toMatch(/unknown tool/i);
    expect(badValidation.errors.join(" ")).toMatch(/step budget/i);
    expect(badValidation.errors.join(" ")).toMatch(/maxParallel/i);

    const menuOnly: WorkflowDefinition = {
      id: "perm",
      name: "Permissions",
      steps: [
        {
          id: "word",
          toolId: "word_counter",
          inputs: { text: fromInput("text") },
        },
      ],
    };
    expect(
      validateWorkflow(menuOnly, {
        environment: "node",
        permissions: { allowedToolIds: ["json_formatter"] },
      }).errors.join(" "),
    ).toMatch(/not permitted/i);
  });

  it("executes the JSON checksum reference workflow with typed outputs and progress", async () => {
    const lifecycle: string[] = [];
    const progress: number[] = [];
    const result = await runWorkflow(jsonChecksumWorkflow, {
      ...runOptions(),
      inputs: { text: '{"name":"Utilora"}' },
      onStepState: (stepId, state) => lifecycle.push(`${stepId}:${state}`),
      onProgress: (value) => progress.push(value.percent),
    });
    expect(result.state).toBe("completed");
    expect(result.completedSteps).toBe(2);
    const expectedFormatted = '{\n  "name": "Utilora"\n}';
    expect(result.outputs).toEqual({
      formatted: expectedFormatted,
      checksum: createHash("sha256").update(expectedFormatted).digest("hex"),
    });
    expect(result.creditsUsed).toBe(2);
    expect(progress[progress.length - 1]).toBe(100);
    expect(lifecycle).toContain("format:completed");
    expect(lifecycle).toContain("checksum:completed");
  });

  it("skips conditioned steps, enforces credit budgets and honours cancellation", async () => {
    const conditional: WorkflowDefinition = {
      id: "conditional",
      name: "Conditional",
      inputs: { text: { required: true } },
      steps: [
        {
          id: "format",
          toolId: "json_formatter",
          inputs: { text: fromInput("text"), mode: literal("format") },
        },
        {
          id: "hash",
          toolId: "sha256_checksum",
          inputs: { text: fromStep("format", "result") },
          when: { stepId: "format", path: "valid", equals: false },
        },
      ],
      outputs: { formatted: fromStep("format", "result") },
    };
    const skipped = await runWorkflow(conditional, {
      ...runOptions(),
      inputs: { text: '{"a":1}' },
    });
    expect(skipped.state).toBe("completed");
    expect(skipped.stepResults.hash?.state).toBe("skipped");
    expect(skipped.partial).toBe(true);
    expect(skipped.outputs.formatted).toBe('{\n  "a": 1\n}');

    const budgeted: WorkflowDefinition = {
      ...jsonChecksumWorkflow,
      budget: { maxSteps: 2, maxCredits: 1 },
    };
    const budgetResult = await runWorkflow(budgeted, {
      ...runOptions(),
      inputs: { text: '{"a":1}' },
    });
    expect(budgetResult.state).toBe("failed");
    expect(budgetResult.stepResults.checksum?.error?.code).toBe(
      "BUDGET_EXCEEDED",
    );
    expect(budgetResult.creditsUsed).toBe(1);

    const controller = new AbortController();
    controller.abort();
    const cancelled = await runWorkflow(jsonChecksumWorkflow, {
      ...runOptions(),
      inputs: { text: '{"a":1}' },
      signal: controller.signal,
    });
    expect(cancelled.state).toBe("cancelled");
    expect(
      Object.values(cancelled.stepResults).every(
        (step) => step.state === "cancelled",
      ),
    ).toBe(true);
  });

  it("runs the image resize/compress workflow with file references and intermediate cleanup", async () => {
    const store = createTestStore();
    const seed = await store.seed(
      Uint8Array.from(examplePngBytes),
      "source.png",
      "image/png",
    );
    const result = await runWorkflow(imageOptimizeWorkflow, {
      ...runOptions(),
      inputs: { fileId: seed.fileId, width: 4, quality: 80, format: "jpeg" },
      files: store.filesApi,
    });
    expect(result.state, JSON.stringify(result.stepResults)).toBe("completed");
    const outputId = result.outputs.fileId as string;
    expect(typeof outputId).toBe("string");
    expect(result.outputs.filename).toBe("compressed-image.jpg");
    expect(result.outputs.originalSize).toBe(examplePngBytes.length);
    expect(store.files.has(outputId)).toBe(true);
    const output = store.files.get(outputId)!;
    expect(output.format).toBe("jpeg");
    expect(inspectImage(output.bytes)).toMatchObject({
      format: "jpeg",
      width: 4,
      height: 4,
    });
    expect(result.intermediateFileIds.length).toBe(1);
    expect(store.files.has(result.intermediateFileIds[0]!)).toBe(false);
    expect(store.files.has(seed.fileId)).toBe(true);
  });

  it("runs the PDF extract/rotate workflow and produces a rotated one-page PDF", async () => {
    const store = createTestStore();
    const seed = await store.seed(
      Uint8Array.from(examplePdfBytes),
      "source.pdf",
      "application/pdf",
    );
    const result = await runWorkflow(pdfExtractRotateWorkflow, {
      ...runOptions(),
      inputs: { fileId: seed.fileId, pages: "1", degrees: "90" },
      files: store.filesApi,
    });
    expect(result.state, JSON.stringify(result.stepResults)).toBe("completed");
    const outputId = result.outputs.fileId as string;
    expect(result.outputs.filename).toBe("rotated-pages.pdf");
    expect(result.outputs.pageCount).toBe(1);
    const output = store.files.get(outputId)!;
    const info = await inspectPdf(output.bytes);
    expect(info.pageCount).toBe(1);
    expect(info.pages[0]?.rotation).toBe(90);
  });
});

describe("Phase 2 structured file references and transfers", () => {
  it("executes archive, media and image tools with structured fileId inputs/outputs", async () => {
    const store = createTestStore();
    const png = await store.seed(
      Uint8Array.from(examplePngBytes),
      "photo.png",
      "image/png",
    );
    const resized = await execute(
      "image_resizer",
      { fileId: png.fileId, width: 3, height: 3, scale: 0, fit: "stretch" },
      { environment: "node", randomUUID, files: store.filesApi },
    );
    expect(resized.state).toBe("completed");
    if (resized.state !== "completed") throw new Error("resize failed");
    const out = resized.output as {
      fileId: string;
      width: number;
      height: number;
    };
    expect(out).toMatchObject({ width: 3, height: 3 });
    expect(store.files.get(out.fileId)?.format).toBe("png");

    const zipInputBytes = new Uint8Array(
      await (async () => {
        const result = await execute(
          "archive_zip_creator",
          {
            files: [
              {
                name: "readme.txt",
                bytes: Array.from(new TextEncoder().encode("hello")),
              },
              { name: "image.png", fileId: png.fileId },
            ],
            compression: "deflate",
          },
          { environment: "node", randomUUID, files: store.filesApi },
        );
        expect(result.state).toBe("completed");
        if (result.state !== "completed") throw new Error("zip failed");
        const zipOut = result.output as {
          fileId: string;
          entryCount: number;
          filename: string;
        };
        expect(zipOut.entryCount).toBe(2);
        expect(zipOut.filename).toBe("archive.zip");
        const zipRecord = store.files.get(zipOut.fileId)!;
        expect(zipRecord.mime).toBe("application/zip");
        const inspection = inspectZip(zipRecord.bytes);
        expect(inspection.valid).toBe(true);
        expect(inspection.entries.map((entry) => entry.name)).toEqual([
          "readme.txt",
          "image.png",
        ]);
        return zipRecord.bytes;
      })(),
    );
    expect(zipInputBytes[0]).toBe(0x50);

    const media = await execute(
      "media_metadata_inspector",
      { bytes: Array.from(new TextEncoder().encode("RIFF")) },
      { environment: "node", randomUUID },
    );
    expect(media.state).toBe("failed");
  });

  it("prepares compatible tool transfers without uploading", async () => {
    const store = createTestStore();
    const png = Uint8Array.from(examplePngBytes);
    const fileTransfer = {
      id: "transfer_preview",
      ownerId: "owner",
      sourceToolId: "image_resizer",
      createdAt: 0,
      expiresAt: Date.now() + 60_000,
      payload: transferFromFile({
        name: "result.png",
        bytes: png,
        mime: "image/png",
      }),
    };
    const compatible = findCompatibleTools(fileTransfer);
    const ids = compatible.map((tool) => tool.toolId);
    expect(ids).toContain("image_compressor");
    expect(ids).toContain("image_converter");
    expect(ids).toContain("image_cropper");
    expect(ids).toContain("archive_zip_creator");
    expect(ids).not.toContain("image_resizer");

    const prepared = await prepareTransferInput(
      fileTransfer,
      "image_compressor",
      async (file) =>
        (await store.seed(file.bytes, file.name, file.mime)).fileId,
    );
    expect(prepared?.inputs.fileId).toMatch(/^tmp_test_file_/);
    const legacy = await prepareTransferInput(fileTransfer, "image_inspector");
    expect(Array.isArray(legacy?.inputs.bytes)).toBe(true);

    const textTransfer = {
      ...fileTransfer,
      sourceToolId: "word_counter",
      payload: { kind: "text" as const, text: '{"a":1}', format: "json" },
    };
    const jsonTarget = await prepareTransferInput(
      textTransfer,
      "json_formatter",
    );
    expect(jsonTarget?.inputs).toEqual({ text: '{"a":1}', mode: "format" });
    expect(
      findCompatibleTools(textTransfer).map((tool) => tool.toolId),
    ).toContain("json_to_csv");
  });
});
