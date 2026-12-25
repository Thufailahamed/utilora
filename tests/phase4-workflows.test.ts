import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { detectFileFormat } from "../packages/file-core/index.ts";
import {
  exampleJpegBytes,
  examplePngBytes,
} from "../packages/tool-registry/fixtures.ts";
import {
  IMAGE_WORKFLOWS,
  REFERENCE_WORKFLOWS,
  imageBulkWebConversionWorkflow,
  imageDocumentPreparationWorkflow,
  imageEcommerceWorkflow,
  imagePrivacyProtectionWorkflow,
  imageSocialPreparationWorkflow,
  imageWebsiteOptimizationWorkflow,
  runWorkflow,
  validateWorkflow,
} from "../packages/workflow-engine/index.ts";
import { IMAGE_WORKFLOW_UI } from "../apps/web/lib/image-workflow-ui.ts";
import * as E from "../packages/image-engine/index.ts";
import { inspectZip } from "../packages/archive-engine/index.ts";
import { inspectPdf } from "../packages/pdf-engine/index.ts";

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

function makePng(
  width: number,
  height: number,
  fn: (x: number, y: number) => [number, number, number, number],
) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = fn(x, y);
      const i = (y * width + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = a;
    }
  return E.encodePng({ width, height, data });
}

const runOptions = () => ({ environment: "node" as const, randomUUID });

describe("Phase 4 image workflows", () => {
  it("defines complete runnable UI metadata for all six image workflows", () => {
    expect(Object.keys(IMAGE_WORKFLOW_UI).sort()).toEqual(
      IMAGE_WORKFLOWS.map((workflow) => workflow.id).sort(),
    );
    for (const workflow of IMAGE_WORKFLOWS) {
      const ui = IMAGE_WORKFLOW_UI[workflow.id]!;
      expect(ui.title.length).toBeGreaterThan(0);
      expect(ui.description.length).toBeGreaterThan(0);
      expect(ui.outputHint.length).toBeGreaterThan(0);
      expect(["single", "multi"]).toContain(ui.fileMode);
      expect(ui.fields.length).toBeGreaterThan(0);
      const inputKeys = Object.keys(workflow.inputs ?? {}).filter(
        (key) => key !== "fileId" && key !== "files",
      );
      expect(ui.fields.map((field) => field.key).sort()).toEqual(
        inputKeys.sort(),
      );
      for (const field of ui.fields) {
        expect(["number", "select", "text", "textarea"]).toContain(field.kind);
        expect(field.label.length).toBeGreaterThan(0);
        if (field.kind === "select") {
          expect(Array.isArray(field.options)).toBe(true);
          expect(field.options!.length).toBeGreaterThan(1);
        }
      }
    }
    expect(IMAGE_WORKFLOW_UI["image-website-optimization"]!.fields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "format", kind: "select" }),
        expect.objectContaining({ key: "quality", kind: "number" }),
      ]),
    );
    expect(IMAGE_WORKFLOW_UI["image-privacy-protection"]!.fields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "regions", kind: "textarea" }),
        expect.objectContaining({ key: "mode", kind: "select" }),
      ]),
    );
    expect(IMAGE_WORKFLOW_UI["image-bulk-web-conversion"]!.fileMode).toBe(
      "multi",
    );
  });

  it("registers and validates six image workflows with permissions and budgets", () => {
    expect(IMAGE_WORKFLOWS).toHaveLength(6);
    expect(REFERENCE_WORKFLOWS).toHaveLength(34);
    for (const workflow of IMAGE_WORKFLOWS) {
      const validation = validateWorkflow(workflow, {
        environment: "node",
        permissions: workflow.permissions,
      });
      expect(
        validation.valid,
        `${workflow.id}: ${validation.errors.join("; ")}`,
      ).toBe(true);
      expect(workflow.budget?.maxSteps).toBeGreaterThanOrEqual(
        workflow.steps.length,
      );
      expect(workflow.permissions?.allowedToolIds?.length).toBeGreaterThan(0);
    }
  });

  it("runs the website optimization workflow: resize → convert → compress → strip metadata", async () => {
    const store = createTestStore();
    const seed = await store.seed(
      Uint8Array.from(exampleJpegBytes),
      "hero.jpg",
      "image/jpeg",
    );
    const result = await runWorkflow(imageWebsiteOptimizationWorkflow, {
      ...runOptions(),
      inputs: {
        fileId: seed.fileId,
        maxWidth: 64,
        format: "webp",
        quality: 70,
      },
      files: store.filesApi,
    });
    expect(result.state, JSON.stringify(result.stepResults)).toBe("completed");
    expect(result.outputs.format).toBe("webp");
    expect(result.outputs.filename).toMatch(/\.webp$/);
    const file = store.files.get(result.outputs.fileId as string)!;
    expect(E.inspectImage(file.bytes).format).toBe("webp");
    expect(E.inspectImage(file.bytes).width).toBe(64);
    expect(E.readImageMetadata(file.bytes).exif.present).toBe(false);
    expect(result.intermediateFileIds.length).toBe(3);
    for (const id of result.intermediateFileIds)
      expect(store.files.has(id)).toBe(false);
    expect(store.files.has(seed.fileId)).toBe(true);
  });

  it(
    "runs the e-commerce workflow: remove → replace background → resize → compress",
    { timeout: 60_000 },
    async () => {
      const store = createTestStore();
      const source = makePng(32, 32, (x, y) =>
        x >= 8 && x < 24 && y >= 8 && y < 24
          ? [220, 40, 60, 255]
          : [255, 255, 255, 255],
      );
      const seed = await store.seed(source, "product.png", "image/png");
      const result = await runWorkflow(imageEcommerceWorkflow, {
        ...runOptions(),
        inputs: {
          fileId: seed.fileId,
          backgroundColor: "#102030",
          width: 128,
          tolerance: 24,
        },
        files: store.filesApi,
      });
      expect(result.state, JSON.stringify(result.stepResults)).toBe(
        "completed",
      );
      const output = store.files.get(result.outputs.fileId as string)!;
      expect(E.inspectImage(output.bytes)).toMatchObject({
        format: "webp",
        width: 128,
        height: 128,
      });
      // Corner should now be the new solid background, not white.
      const decoded = await E.decodeRaster(output.bytes);
      expect(decoded.width).toBe(128);
      expect(Array.from(decoded.data.subarray(0, 3))).not.toEqual([
        255, 255, 255,
      ]);
    },
  );

  it(
    "runs the social preparation workflow: aspect ratio → resize → text → compress",
    { timeout: 60_000 },
    async () => {
      const store = createTestStore();
      const source = makePng(64, 40, (x, y) => [
        40 + x * 2,
        80 + y * 2,
        140,
        255,
      ]);
      const seed = await store.seed(source, "post.png", "image/png");
      const result = await runWorkflow(imageSocialPreparationWorkflow, {
        ...runOptions(),
        inputs: {
          fileId: seed.fileId,
          ratio: "1:1",
          background: "#181818",
          width: 128,
          headline: "Launch day",
          quality: 80,
        },
        files: store.filesApi,
      });
      expect(result.state, JSON.stringify(result.stepResults)).toBe(
        "completed",
      );
      const output = store.files.get(result.outputs.fileId as string)!;
      expect(E.inspectImage(output.bytes)).toMatchObject({
        format: "jpeg",
        width: 128,
        height: 128,
      });
    },
  );

  it("runs document preparation: crop → contrast → metadata removal → PDF conversion", async () => {
    const store = createTestStore();
    const source = makePng(40, 40, (x, y) => [200 - x, 200 - y, 190, 255]);
    const seed = await store.seed(source, "scan.png", "image/png");
    const result = await runWorkflow(imageDocumentPreparationWorkflow, {
      ...runOptions(),
      inputs: {
        fileId: seed.fileId,
        x: 0,
        y: 0,
        width: 24,
        height: 24,
        contrast: 30,
      },
      files: store.filesApi,
    });
    expect(result.state, JSON.stringify(result.stepResults)).toBe("completed");
    expect(result.outputs.format).toBe("pdf");
    expect(result.outputs.filename).toBe("scanned-document.pdf");
    const pdfFile = store.files.get(result.outputs.fileId as string)!;
    const info = await inspectPdf(pdfFile.bytes);
    expect(info.pageCount).toBe(1);
    expect(info.encrypted).toBe(false);
  });

  it("runs privacy protection: pixelate regions → strip metadata", async () => {
    const store = createTestStore();
    const source = makePng(32, 32, (x, y) =>
      (x + y) % 2 === 0 ? [30, 30, 30, 255] : [220, 220, 220, 255],
    );
    const seed = await store.seed(source, "private.png", "image/png");
    const result = await runWorkflow(imagePrivacyProtectionWorkflow, {
      ...runOptions(),
      inputs: {
        fileId: seed.fileId,
        regions: JSON.stringify([{ x: 8, y: 8, width: 16, height: 16 }]),
        radius: 8,
        mode: "pixelate",
      },
      files: store.filesApi,
    });
    expect(result.state, JSON.stringify(result.stepResults)).toBe("completed");
    expect(result.outputs.format).toBe("png");
    const output = store.files.get(result.outputs.fileId as string)!;
    expect(E.inspectImage(output.bytes)).toMatchObject({
      format: "png",
      width: 32,
      height: 32,
    });
    expect(E.readImageMetadata(output.bytes).exif.present).toBe(false);
  });

  it("runs bulk web conversion: resize + convert + compress + strip metadata → ZIP", async () => {
    const store = createTestStore();
    const seedA = await store.seed(
      Uint8Array.from(examplePngBytes),
      "a.png",
      "image/png",
    );
    const seedB = await store.seed(
      Uint8Array.from(exampleJpegBytes),
      "b.jpg",
      "image/jpeg",
    );
    const result = await runWorkflow(imageBulkWebConversionWorkflow, {
      ...runOptions(),
      inputs: {
        files: [
          { name: "a.png", fileId: seedA.fileId },
          { name: "b.jpg", fileId: seedB.fileId },
        ],
        maxWidth: 64,
        maxHeight: 64,
        quality: 70,
        format: "webp",
      },
      files: store.filesApi,
    });
    expect(result.state, JSON.stringify(result.stepResults)).toBe("completed");
    const zip = inspectZip(
      store.files.get(result.outputs.fileId as string)!.bytes,
    );
    expect(zip.valid).toBe(true);
    expect(zip.entries.map((entry) => entry.name)).toEqual([
      "a-web.webp",
      "b-web.webp",
    ]);
  });
});
