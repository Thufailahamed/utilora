import { describe, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  FILE_POLICIES,
  createMemoryTempStore,
  createDownloadManager,
  csvEscapeCell,
  detectFileFormat,
  formatCapabilities,
  sanitizeFilename,
  validateFile,
  ensureExtension,
} from "../packages/file-core/index.ts";
import {
  createNodeTempStore,
  readAllowedFile,
} from "../packages/file-core/node.ts";
import {
  detectCapabilities,
  localMemoryBudget,
  processingLocationLabel,
  recommendedConcurrency,
  routeExecution,
  type DeviceCapabilities,
} from "../packages/processing-router/index.ts";
import {
  WorkerPool,
  WorkerTaskError,
  createWorkerTaskHandler,
  type WorkerLike,
  type WorkerResponse,
} from "../packages/worker-runtime/index.ts";
import {
  WASM_ADD_MODULE,
  createWasmRegistry,
  detectWasmCapabilities,
} from "../packages/wasm-runtime/index.ts";
import {
  convertTextEncoding,
  countText,
  decodeText,
  encodeText,
  normalizeLineEndings,
  parseCsv,
  parseJsonSafe,
  parseXmlSafe,
  runSafeRegex,
  stringifyCsv,
  transformText,
  validateSafeRegex,
} from "../packages/text-engine/index.ts";
import {
  aggregateRows,
  csvToJson,
  dedupeRows,
  filterRows,
  jsonToCsv,
  mapColumns,
  parseJsonRows,
  sortRows,
  summarizeRows,
  validateRows,
} from "../packages/data-engine/index.ts";
import {
  createZip,
  extractZip,
  gunzipBytes,
  gzipBytes,
  inspectZip,
} from "../packages/archive-engine/index.ts";
import {
  Decimal,
  calculateStatistics,
  convertUnit,
  evaluateExpression,
  roundNumber,
  validateExpression,
} from "../packages/calculator-engine/index.ts";
import {
  cropImage,
  decodeImage,
  decodePng,
  encodeImage,
  encodePng,
  flipImage,
  inspectImage,
  rotateImage,
  resizeImage,
  transformImage,
  type RasterImage,
} from "../packages/image-engine/index.ts";
import {
  createPdf,
  extractPdfPages,
  inspectPdf,
  parsePageRange,
  reorderPdfPages,
  rotatePdfPages,
  validatePdfBytes,
} from "../packages/pdf-engine/index.ts";
import {
  createTestWav,
  inspectMedia,
  trimWav,
} from "../packages/media-engine/index.ts";
import {
  retryFailedBatchItems,
  runBatch,
} from "../packages/batch-engine/index.ts";
import { zipSync } from "fflate";
import { createRuntime } from "../packages/tool-runtime/index.ts";
import {
  createTransferStore,
  findCompatibleTools,
} from "../packages/tool-transfer/index.ts";

const pdfBytes = new TextEncoder().encode(
  "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n/Encrypt\n%%EOF\n",
);

function rgbaImage(width: number, height: number): RasterImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      data[offset] = x * 80 + 20;
      data[offset + 1] = y * 80 + 30;
      data[offset + 2] = 120;
      data[offset + 3] = 255;
    }
  }
  return { width, height, data };
}

describe("Phase 2 file core", () => {
  it("detects formats from content signatures rather than names", () => {
    const png = encodePng(rgbaImage(1, 1));
    const detected = detectFileFormat({
      bytes: png,
      name: "not-a-png.txt",
      mime: "text/plain",
    });
    expect(detected.format).toBe("png");
    expect(detected.mime).toBe("image/png");
    expect(detected.declaredMismatch).toBe(true);
    expect(
      detectFileFormat({ bytes: new TextEncoder().encode("hello") }).format,
    ).toBe("txt");
    expect(detectFileFormat({ bytes: pdfBytes }).format).toBe("pdf");
    expect(
      detectFileFormat({ bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04]) })
        .format,
    ).toBe("zip");
  });

  it("validates files by signature, structure and policy", () => {
    const valid = validateFile(
      { bytes: pdfBytes, name: "a.pdf", mime: "application/pdf" },
      FILE_POLICIES.pdf!,
    );
    expect(valid.valid).toBe(true);
    const mismatch = validateFile(
      {
        bytes: encodePng(rgbaImage(1, 1)),
        name: "evil.pdf",
        mime: "application/pdf",
      },
      FILE_POLICIES.pdf!,
    );
    expect(mismatch.valid).toBe(false);
    expect(mismatch.issues.map((issue) => issue.code)).toContain(
      "UNSUPPORTED_FORMAT",
    );

    const svg = new TextEncoder().encode(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    );
    const unsafe = validateFile(
      { bytes: svg, name: "x.svg", mime: "image/svg+xml" },
      FILE_POLICIES.text!,
    );
    expect(unsafe.valid).toBe(false);
    expect(unsafe.issues.some((issue) => issue.code === "UNSAFE_SVG")).toBe(
      true,
    );

    const xml = new TextEncoder().encode('<!DOCTYPE x [<!ENTITY y "z">]><x/>');
    const unsafeXml = validateFile(
      { bytes: xml, name: "x.xml", mime: "application/xml" },
      FILE_POLICIES.data!,
    );
    expect(unsafeXml.valid).toBe(false);
    expect(unsafeXml.issues.some((issue) => issue.code === "UNSAFE_XML")).toBe(
      true,
    );

    const empty = validateFile({ bytes: new Uint8Array() }, FILE_POLICIES.any!);
    expect(empty.valid).toBe(false);
  });

  it("sanitizes unsafe filenames and distinguishes capabilities", () => {
    const sanitizedPath = sanitizeFilename("../../etc/passwd");
    expect(sanitizedPath).not.toContain("/");
    expect(sanitizedPath).not.toContain("\\");
    expect(sanitizedPath).not.toBe("..");
    expect(sanitizedPath.endsWith("passwd")).toBe(true);
    expect(sanitizeFilename("..\\..\\evil\u0000.txt")).not.toContain("/");
    expect(sanitizeFilename("CON.txt")).toBe("file-CON.txt");
    expect(sanitizeFilename("a".repeat(200) + ".png").endsWith(".png")).toBe(
      true,
    );
    expect(ensureExtension("result", ".pdf")).toBe("result.pdf");
    expect(formatCapabilities("pdf")).toMatchObject({
      detected: true,
      readable: true,
      editable: true,
    });
    expect(formatCapabilities("docx")).toMatchObject({
      detected: true,
      readable: false,
    });
    expect(formatCapabilities("unknown-format").readable).toBe(false);
    expect(csvEscapeCell("=cmd|calc")).toBe("'=cmd|calc");
    expect(csvEscapeCell("a,b")).toBe('"a,b"');
  });

  it("tracks ownership, quotas and expiration in temp stores", async () => {
    let now = 1000;
    const store = createMemoryTempStore({
      maxTotalBytes: 20,
      maxEntryBytes: 10,
      maxEntries: 2,
      defaultTtlMs: 500,
      now: () => now,
    });
    const file = await store.put({
      bytes: new Uint8Array([1, 2, 3]),
      name: "a.bin",
      ownerId: "owner-a",
      ttlMs: 100,
    });
    expect((await store.get(file.id, "owner-a"))?.bytes.length).toBe(3);
    expect(await store.get(file.id, "owner-b")).toBeNull();
    await expect(
      store.put({
        bytes: new Uint8Array(11),
        name: "big.bin",
        ownerId: "owner-a",
      }),
    ).rejects.toThrow();
    now += 200;
    expect(await store.get(file.id, "owner-a")).toBeNull();
    const list = await store.list("owner-a");
    expect(list).toHaveLength(0);
  });

  it("creates node temp files with owner-only cleanup and safe file access", async () => {
    const dir = await mkdtemp(join(tmpdir(), "utilora-test-"));
    const root = join(dir, "allowed");
    const { mkdir, writeFile } = await import("node:fs/promises");
    await mkdir(root);
    await writeFile(join(root, "inside.txt"), "secret inside");
    await writeFile(join(dir, "outside.txt"), "outside");
    try {
      const store = await createNodeTempStore({ directory: join(dir, "temp") });
      const record = await store.put({
        bytes: new Uint8Array([1, 2, 3]),
        name: "Test.txt",
        ownerId: "owner",
        ttlMs: 10_000,
      });
      expect(record.format).toBe("txt");
      expect((await store.get(record.id, "owner"))?.bytes.length).toBe(3);
      expect(await store.get(record.id, "other")).toBeNull();
      const allowed = await readAllowedFile(root, "inside.txt");
      expect(allowed.name).toBe("inside.txt");
      expect(allowed.checksum).toHaveLength(64);
      await expect(readAllowedFile(root, "../outside.txt")).rejects.toThrow(
        /permitted directory/,
      );
      await store.dispose();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("revokes download object URLs after use", async () => {
    const revoked: string[] = [];
    let trigger = "";
    let counter = 0;
    const manager = createDownloadManager({
      createObjectUrl: () => `blob:test-${++counter}`,
      revokeObjectUrl: (url) => revoked.push(url),
      triggerDownload: (_url, filename) => {
        trigger = filename;
      },
      packageFiles: async (files) => new Uint8Array([files.length]),
    });
    manager.downloadText("../../evil.txt", "text/plain", "hello");
    expect(trigger).not.toContain("/");
    const batch = await manager.downloadFiles([
      { name: "a.txt", bytes: new Uint8Array([1]) },
      { name: "b.txt", bytes: new Uint8Array([2]) },
    ]);
    expect(batch).toEqual({ kind: "zip", filename: "utilora-files.zip" });
  });
});

describe("Phase 2 execution router", () => {
  const caps: DeviceCapabilities = {
    runtime: "browser",
    workers: true,
    wasm: true,
    wasmSimd: false,
    wasmThreads: false,
    offscreenCanvas: true,
    webCodecs: false,
    sharedArrayBuffer: false,
    crossOriginIsolated: false,
    indexedDB: true,
    opfs: false,
    fileSystemAccess: false,
    clipboard: true,
    streams: true,
    compressionStreams: true,
    createImageBitmap: true,
    hardwareConcurrency: 8,
    deviceMemoryGb: 8,
    lowPower: false,
  };

  it("prioritizes local execution for light and medium browser work", () => {
    expect(
      routeExecution({ runtime: "browser", complexity: "light" }, caps).target,
    ).toBe("main-thread");
    expect(
      routeExecution({ runtime: "browser", complexity: "medium" }, caps).target,
    ).toBe("web-worker");
    expect(
      routeExecution(
        { runtime: "browser", complexity: "light", prefers: { wasm: true } },
        caps,
      ).target,
    ).toBe("web-worker");
    expect(
      routeExecution(
        { runtime: "browser", complexity: "light", engine: "browser-native" },
        caps,
      ).target,
    ).toBe("browser-native");
    expect(
      routeExecution({ runtime: "node", complexity: "heavy" }, caps).target,
    ).toBe("node");
  });

  it("never auto-uploads when local execution fails or consent is missing", () => {
    const noWorkers = { ...caps, workers: false };
    const decision = routeExecution(
      { runtime: "browser", complexity: "heavy", file: { private: true } },
      noWorkers,
    );
    expect(decision.target).toBeNull();
    expect(decision.blocked).toBe("CAPABILITY_REQUIRED");
    expect(decision.explanation).toMatch(/consent/i);
    expect(decision.requiresUserConfirmation).toBe(false);

    const remoteWithoutConsent = routeExecution(
      {
        runtime: "browser",
        complexity: "heavy",
        privacy: { allowRemoteUpload: true, remoteConsent: false },
        infrastructure: { remoteJobsAvailable: true },
      },
      noWorkers,
    );
    expect(remoteWithoutConsent.target).toBeNull();

    const remoteWithConsent = routeExecution(
      {
        runtime: "browser",
        complexity: "heavy",
        privacy: { allowRemoteUpload: true, remoteConsent: true },
        infrastructure: { remoteJobsAvailable: true },
      },
      noWorkers,
    );
    expect(remoteWithConsent.target).toBe("remote-compute");
    expect(remoteWithConsent.requiresUserConfirmation).toBe(true);

    const localOnly = routeExecution(
      {
        runtime: "browser",
        complexity: "heavy",
        privacy: {
          localOnly: true,
          allowRemoteUpload: true,
          remoteConsent: true,
        },
        infrastructure: { remoteJobsAvailable: true },
      },
      noWorkers,
    );
    expect(localOnly.blocked).toBe("PRIVACY_LOCAL_ONLY");
  });

  it("detects capabilities and computes conservative device budgets", () => {
    const detected = detectCapabilities({});
    expect(detected.runtime).toBe("unknown");
    expect(detected.workers).toBe(false);
    expect(recommendedConcurrency({ ...caps, hardwareConcurrency: 2 })).toBe(1);
    expect(recommendedConcurrency(caps)).toBe(4);
    expect(
      localMemoryBudget({ ...caps, deviceMemoryGb: 2 }).maxLocalFileBytes,
    ).toBe(4 * 1024 * 1024);
    expect(processingLocationLabel("web-worker")).toBe("Local device");
    expect(processingLocationLabel("remote-compute")).toBe(
      "Utilora infrastructure",
    );
    expect(processingLocationLabel(null)).toBe("Unavailable");
  });
});

class FakeWorker implements WorkerLike {
  private listeners = new Map<string, ((event: unknown) => void)[]>();
  terminated = false;
  constructor(
    private onTask: (
      request: { taskId: string; payload: unknown },
      worker: FakeWorker,
    ) => void,
  ) {}
  postMessage(message: unknown) {
    if (this.terminated) throw new Error("terminated");
    const request = message as {
      type?: string;
      taskId?: string;
      payload?: unknown;
    };
    if (request.type === "task")
      this.onTask({ taskId: request.taskId!, payload: request.payload }, this);
  }
  addEventListener(type: string, listener: (event: unknown) => void) {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }
  removeEventListener(type: string, listener: (event: unknown) => void) {
    const list = this.listeners.get(type) ?? [];
    this.listeners.set(
      type,
      list.filter((item) => item !== listener),
    );
  }
  emit(type: string, event: unknown) {
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }
  terminate() {
    this.terminated = true;
  }
}

describe("Phase 2 worker runtime", () => {
  it("queues tasks, bounds concurrency, reports progress and uses transferables", async () => {
    let concurrent = 0;
    let peak = 0;
    let transfers = 0;
    const pool = new WorkerPool({
      maxConcurrency: 2,
      hardwareConcurrency: 8,
      createWorker: () =>
        new FakeWorker((request, worker) => {
          transfers++;
          const payload = request.payload as { id: string; delay: number };
          concurrent++;
          peak = Math.max(peak, concurrent);
          worker.emit("message", {
            data: {
              type: "progress",
              taskId: request.taskId,
              progress: { value: 0.5, stage: "half" },
            },
          });
          setTimeout(() => {
            concurrent--;
            worker.emit("message", {
              data: {
                type: "result",
                taskId: request.taskId,
                output: payload.id,
              },
            });
          }, payload.delay);
        }),
    });
    const progress: number[] = [];
    const results = await Promise.all(
      ["a", "b", "c", "d"].map((id) =>
        pool.run<string>(
          { id, delay: 5 },
          {
            transfer: [] as Transferable[],
            onProgress: (value) => progress.push(value.value ?? 0),
          },
        ),
      ),
    );
    expect(results).toEqual(["a", "b", "c", "d"]);
    expect(peak).toBeLessThanOrEqual(2);
    expect(transfers).toBe(4);
    expect(progress.length).toBe(4);
    expect(pool.stats().completed).toBe(4);
    await pool.dispose();
  });

  it("handles cancellation, worker crashes and inline fallback", async () => {
    const pool = new WorkerPool({
      maxConcurrency: 1,
      createWorker: () => new FakeWorker(() => undefined),
    });
    const controller = new AbortController();
    const pending = pool.run({ slow: true }, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ code: "CANCELLED" });
    expect(pool.stats().cancelled).toBe(1);
    await pool.dispose();

    let created = 0;
    const crashing = new WorkerPool({
      maxConcurrency: 1,
      createWorker: () => {
        created++;
        const worker = new FakeWorker((request, current) => {
          if (created === 1) {
            current.emit("error", new Error("crash"));
          } else {
            current.emit("message", {
              data: {
                type: "result",
                taskId: request.taskId,
                output: "recovered",
              },
            });
          }
        });
        return worker;
      },
    });
    await expect(crashing.run("a")).rejects.toMatchObject({
      code: "WORKER_CRASHED",
    });
    expect(await crashing.run("b")).toBe("recovered");
    await crashing.dispose();

    const fallback = new WorkerPool({
      inlineFallback: (payload, context) => {
        context.progress({ value: 0.25, indeterminate: false });
        return { echoed: payload };
      },
    });
    const output = await fallback.run<{ echoed: string }>("hello");
    expect(output.echoed).toBe("hello");
    expect(fallback.stats().fallbackRuns).toBe(1);

    const unavailable = new WorkerPool();
    await expect(unavailable.run("x")).rejects.toBeInstanceOf(WorkerTaskError);
  });

  it("runs the worker-side task protocol with cancellation and errors", async () => {
    const posted: WorkerResponse[] = [];
    let listener: ((event: { data: unknown }) => void) | null = null;
    const scope = {
      postMessage(message: unknown) {
        posted.push(message as WorkerResponse);
      },
      addEventListener(
        _type: "message",
        cb: (event: { data: unknown }) => void,
      ) {
        listener = cb;
      },
    };
    createWorkerTaskHandler(scope, async (payload, context) => {
      if (payload === "fail") throw new Error("boom");
      context.progress({ value: 0.4 });
      return { ok: payload };
    });
    expect(posted[0]).toMatchObject({ type: "ready" });
    listener!({ data: { type: "task", taskId: "t1", payload: "hi" } });
    listener!({ data: { type: "task", taskId: "t2", payload: "fail" } });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(posted.some((message) => message.type === "progress")).toBe(true);
    expect(posted.some((message) => message.type === "result")).toBe(true);
    expect(posted.some((message) => message.type === "error")).toBe(true);
  });
});

describe("Phase 2 WASM runtime", () => {
  it("lazily loads, caches and executes a module with version management", async () => {
    expect(detectWasmCapabilities().wasm).toBe(true);
    let loads = 0;
    const registry = createWasmRegistry();
    const descriptor = {
      id: "math",
      version: "1.0.0",
      license: "MIT",
      load: () => {
        loads++;
        return WASM_ADD_MODULE;
      },
    };
    expect(registry.stats().registered).toBe(0);
    expect(await registry.execute<number>(descriptor, "add", [20, 22])).toBe(
      42,
    );
    expect(await registry.execute<number>(descriptor, "add", [1, 2])).toBe(3);
    expect(loads).toBe(1);
    expect(registry.stats()).toMatchObject({
      registered: 1,
      cachedModules: 1,
      loads: 1,
      executions: 2,
    });
    await registry.preload({ ...descriptor, version: "2.0.0" });
    expect(registry.list()).toHaveLength(2);
    await expect(registry.execute(descriptor, "missing")).rejects.toMatchObject(
      {
        code: "WASM_EXPORT_MISSING",
      },
    );
  });

  it("reports unsupported capabilities and routes worker execution through a bridge", async () => {
    const unavailable = createWasmRegistry({
      capabilities: { ...detectWasmCapabilities(), wasm: false },
    });
    await expect(
      unavailable.execute(
        { id: "m", version: "1.0.0", bytes: WASM_ADD_MODULE },
        "add",
      ),
    ).rejects.toMatchObject({ code: "WASM_UNAVAILABLE" });

    const calls: string[] = [];
    const bridged = createWasmRegistry({
      workerBridge: async ({ exportName, args }) => {
        calls.push(exportName);
        return (args[0] as number) + (args[1] as number);
      },
    });
    const result = await bridged.execute(
      { id: "bridge", version: "1.0.0", bytes: WASM_ADD_MODULE },
      "add",
      [4, 5],
      { worker: true },
    );
    expect(result).toBe(9);
    expect(calls).toEqual(["add"]);
    const threads = await createWasmRegistry({
      capabilities: { ...detectWasmCapabilities(), threads: false },
    })
      .execute(
        {
          id: "threaded",
          version: "1.0.0",
          bytes: WASM_ADD_MODULE,
          threads: true,
        },
        "add",
        [1, 1],
      )
      .catch((error) => error.code);
    expect(threads).toBe("WASM_THREADS_UNAVAILABLE");
  });
});

describe("Phase 2 text and data engines", () => {
  it("converts encodings, line endings and Unicode-aware text", () => {
    const utf16 = encodeText("Hello 世界", "utf-16le", true);
    const decoded = decodeText(utf16);
    expect(decoded.text).toBe("Hello 世界");
    expect(decoded.encoding).toBe("utf-16le");
    const converted = convertTextEncoding(encodeText("café"), "windows-1252");
    expect(decodeText(converted.bytes, "windows-1252").text).toBe("café");
    expect(normalizeLineEndings("a\r\nb\rc", "lf")).toBe("a\nb\nc");
    const stats = countText("Hello world.\n\nGoodbye 世界!");
    expect(stats.words).toBe(4);
    expect(stats.paragraphs).toBe(2);
    expect(stats.lines).toBe(3);
    expect(
      transformText("  hello   WORLD  \n\nhello", {
        letterCase: "title",
        collapseWhitespace: true,
        trimLines: true,
        removeEmptyLines: true,
        dedupeLines: true,
        sortLines: "asc",
      }),
    ).toBe("Hello\nHello World");
  });

  it("parses CSV/JSON/XML safely with bounded parsers", () => {
    const csv = parseCsv('name,note\n"Ada, A",=SUM(1)\nLin,"line1\nline2"');
    expect(csv.rows[0]).toEqual({ name: "Ada, A", note: "=SUM(1)" });
    expect(csv.rows[1]?.note).toBe("line1\nline2");
    const proto = parseCsv("__proto__,constructor\nx,y");
    expect(proto.headers[0]).not.toBe("__proto__");
    expect(proto.headers[0]).toMatch(/^_+proto__$/);
    expect(Object.getPrototypeOf(proto.rows[0])).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(() => parseCsv('a,b\n"unterminated', {})).toThrow(/unterminated/);
    expect(stringifyCsv([{ a: "=1+1", b: "x,y" }])).toBe('a,b\n\'=1+1,"x,y"');
    expect(parseJsonSafe('{"a":1}')).toEqual({ a: 1 });
    expect(() => parseJsonSafe('{"__proto__":{"polluted":true}}')).toThrow(
      /prototype/,
    );
    expect(
      parseXmlSafe("<root><item id='1'>Text &amp; more</item></root>").children,
    ).toHaveLength(1);
    expect(() =>
      parseXmlSafe(
        '<!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><x/>',
      ),
    ).toThrow(/DOCTYPE/);
    expect(() => parseXmlSafe("<a><b></a></b>")).toThrow();
  });

  it("guards regular expressions against catastrophic backtracking", () => {
    expect(validateSafeRegex("(a+)+$").safe).toBe(false);
    expect(validateSafeRegex("(.*)*").safe).toBe(false);
    expect(validateSafeRegex("\\1").safe).toBe(false);
    expect(validateSafeRegex("^[a-z]+@[a-z]+$").safe).toBe(true);
    expect(runSafeRegex("([a-z]+)", "g", "abc DEF").count).toBe(1);
    expect(() => runSafeRegex("(a+)+", "", "aaa")).toThrow(/backtracking/i);
    expect(() => runSafeRegex("[a-z]+", "", "x".repeat(60_000))).toThrow(
      /limit/,
    );
  });

  it("processes structured data with filters, sorting, dedupe, mapping and aggregation", () => {
    const { records, columns } = csvToJson(
      "name,team,score\nAda,Core,10\nLin,Core,20\nAda,Core,10\nBo,Growth,5",
    );
    expect(columns).toEqual(["name", "team", "score"]);
    expect(records).toHaveLength(4);
    const typed = csvToJson("a,b\n1,true\n2,false", { dynamicTyping: true });
    expect(typed.records[0]).toEqual({ a: 1, b: true });
    const deduped = dedupeRows(records);
    expect(deduped.removed).toBe(1);
    const sorted = sortRows(records, {
      column: "score",
      numeric: true,
      direction: "desc",
    });
    expect(sorted[0]?.score).toBe("20");
    expect(
      filterRows(records, [{ column: "team", op: "eq", value: "Core" }]),
    ).toHaveLength(3);
    const mapped = mapColumns(records.slice(0, 1), {
      who: { from: "name", transform: "upper" },
      points: { from: "score", transform: "number" },
    });
    expect(mapped[0]).toEqual({ who: "ADA", points: 10 });
    const agg = aggregateRows(records, {
      groupBy: ["team"],
      metrics: [
        { column: "score", op: "sum", as: "total" },
        { column: "*", op: "count", as: "rows" },
      ],
    });
    expect(agg).toEqual(
      expect.arrayContaining([
        { team: "Core", total: 40, rows: 3 },
        { team: "Growth", total: 5, rows: 1 },
      ]),
    );
    const summary = summarizeRows(records, ["score"]);
    expect(summary.numericColumns[0]).toMatchObject({
      column: "score",
      count: 4,
      sum: 45,
      max: 20,
    });
    const schema = validateRows(typed.records, {
      columns: [
        { name: "a", type: "number", required: true },
        { name: "b", type: "boolean", required: true },
      ],
    });
    expect(schema.valid).toBe(true);
    const jsonRows = parseJsonRows('[{"x":1},{"x":2,"y":{"z":3}}]', {
      flatten: true,
    });
    expect(jsonRows.columns).toEqual(["x", "y.z"]);
    const csvOut = jsonToCsv(jsonRows.rows);
    expect(csvOut.csv).toContain("y.z");
    expect(csvOut.csv.split("\n")[0]).toContain("x");
  });
});

describe("Phase 2 archive engine", () => {
  it("creates, inspects and safely extracts ZIP archives", () => {
    const text = new TextEncoder().encode("hello");
    const zip = createZip([
      { name: "folder/hello.txt", bytes: text },
      { name: "folder/hello.txt", bytes: new TextEncoder().encode("second") },
      { name: "data.json", bytes: new TextEncoder().encode('{"a":1}') },
    ]);
    expect(zip.entryCount).toBe(3);
    const inspection = inspectZip(zip.bytes);
    expect(inspection.valid).toBe(true);
    expect(inspection.entries.map((entry) => entry.name)).toContain(
      "folder/hello-2.txt",
    );
    const extracted = extractZip(zip.bytes);
    expect(extracted.files).toHaveLength(3);
    expect(
      extracted.files[0] && new TextDecoder().decode(extracted.files[0].bytes),
    ).toBe("hello");
    expect(extracted.files[0]?.checksum).toHaveLength(64);
  });

  it("blocks traversal paths and compression bombs before extraction", () => {
    expect(() =>
      createZip([{ name: "../evil.txt", bytes: new Uint8Array([1]) }]),
    ).toThrow(/Unsafe archive path/);
    // Construct a raw traversal ZIP with fflate directly for the attack test.
    const rawMalicious = zipSync({ "../evil.txt": new Uint8Array([1, 2]) });
    expect(inspectZip(rawMalicious).valid).toBe(false);
    expect(() => extractZip(rawMalicious)).toThrow(/traversal|validation/i);

    const zeros = new Uint8Array(300_000);
    const bomb = createZip([{ name: "bomb.bin", bytes: zeros }], { level: 9 });
    const bombInspection = inspectZip(bomb.bytes, { maxCompressionRatio: 20 });
    expect(bombInspection.valid).toBe(false);
    expect(bombInspection.errors.join(" ")).toMatch(/ratio/i);
    expect(() => extractZip(bomb.bytes, { maxCompressionRatio: 20 })).toThrow();
  });

  it("round-trips GZIP and enforces decompression limits", () => {
    const input = new TextEncoder().encode("x".repeat(20_000));
    const gz = gzipBytes(input, 9);
    expect(gz.compressedSize).toBeLessThan(input.length);
    expect(new TextDecoder().decode(gunzipBytes(gz.bytes).bytes)).toBe(
      "x".repeat(20_000),
    );
    expect(() => gunzipBytes(gz.bytes, { maxBytes: 1000 })).toThrow(/limit/);
  });
});

describe("Phase 2 calculator engine", () => {
  it("evaluates expressions with a restricted parser and no eval", () => {
    expect(evaluateExpression("2 + 3 * 4").value).toBe(14);
    expect(evaluateExpression("2 ^ 3 ^ 2").value).toBe(512);
    expect(evaluateExpression("sqrt(16) + abs(-3)").value).toBe(7);
    expect(
      evaluateExpression("sin(90)", { angleMode: "degrees" }).value,
    ).toBeCloseTo(1);
    expect(evaluateExpression("x * 2", { variables: { x: 21 } }).value).toBe(
      42,
    );
    expect(evaluateExpression("1.5e3 + 2").value).toBe(1502);
    expect(() => evaluateExpression("1 / 0")).toThrow(/Division by zero/);
    expect(() => evaluateExpression("sqrt(-1)")).toThrow(/negative/);
    expect(() => evaluateExpression("alert(1)")).toThrow(/Unknown function/);
    expect(() => evaluateExpression("globalThis")).toThrow(/Unknown variable/);
    expect(() => evaluateExpression("1 +")).toThrow();
    expect(() => evaluateExpression("2".repeat(300))).toThrow(/too long/);
    expect(validateExpression("a + b", { a: 1, b: 2 })).toMatchObject({
      valid: true,
      variables: ["a", "b"],
    });
    expect(validateExpression("a +", {}).valid).toBe(false);
  });

  it("uses decimal arithmetic with configurable rounding and statistics", () => {
    expect(Decimal.from("0.1").add("0.2").toString()).toBe("0.3");
    expect(
      Decimal.from("1")
        .divide("3", { precision: 4, rounding: "half-up" })
        .toString(),
    ).toBe("0.3333");
    expect(Decimal.from("2.5").round(0, "half-even").toString()).toBe("2");
    expect(Decimal.from("2.5").round(0, "half-up").toString()).toBe("3");
    expect(Decimal.from("2.345").toFixed(2)).toBe("2.35");
    expect(roundNumber(1.005, 2)).toBe(1.01);
    const stats = calculateStatistics([1, 2, 2, 3, 4]);
    expect(stats).toMatchObject({
      count: 5,
      sum: 12,
      mean: 2.4,
      median: 2,
      mode: [2],
      min: 1,
      max: 4,
    });
    expect(convertUnit(100, "C", "F")).toBeCloseTo(212);
    expect(() => convertUnit(1, "kg", "m")).toThrow(/families/);
  });
});

describe("Phase 2 image, PDF and media engines", () => {
  it("round-trips PNG, performs resize/crop/rotate/flip and converts JPEG", async () => {
    const image = rgbaImage(4, 3);
    const png = encodePng(image);
    expect(inspectImage(png)).toMatchObject({
      format: "png",
      width: 4,
      height: 3,
    });
    const decoded = decodePng(png);
    expect(Array.from(decoded.data)).toEqual(Array.from(image.data));
    const cropped = cropImage(image, { x: 1, y: 1, width: 2, height: 2 });
    expect(cropped.width).toBe(2);
    expect(rotateImage(image, 90)).toMatchObject({ width: 3, height: 4 });
    expect(flipImage(image, "horizontal").data[0]).toBe(
      image.data[(4 - 1) * 4],
    );
    const progress: number[] = [];
    const resized = resizeImage(
      image,
      { width: 8, height: 6 },
      { progress: (value) => progress.push(value) },
    );
    expect(resized).toMatchObject({ width: 8, height: 6 });
    expect(progress[progress.length - 1]).toBe(1);
    const jpeg = await encodeImage(image, {
      format: "jpeg",
      quality: 85,
      environment: "node",
    });
    expect(jpeg[0]).toBe(0xff);
    expect(jpeg[1]).toBe(0xd8);
    const decodedJpeg = await decodeImage(jpeg, { environment: "node" });
    expect(decodedJpeg).toMatchObject({ width: 4, height: 3 });
    const transformed = await transformImage(png, {
      resize: { width: 2 },
      output: "png",
      environment: "node",
    });
    expect(transformed.width).toBe(2);
    expect(transformed.info.height).toBe(2); // contain fit default is stretch; adjusted if wrong
  });

  it("creates, inspects, extracts, rotates and reorders PDFs", async () => {
    const created = await createPdf(
      [
        { text: "Page one", width: 400, height: 500 },
        { text: "Page two", width: 300, height: 600 },
        { text: "Page three" },
      ],
      { title: "Test PDF" },
    );
    expect(created.pageCount).toBe(3);
    const info = await inspectPdf(created.bytes);
    expect(info).toMatchObject({
      pageCount: 3,
      title: "Test PDF",
      encrypted: false,
    });
    expect(info.pages[0]).toMatchObject({ page: 1, width: 400, height: 500 });
    expect(parsePageRange("1,3-last", 4)).toEqual([1, 3, 4]);
    expect(parsePageRange("all", 2)).toEqual([1, 2]);
    expect(() => parsePageRange("4", 3)).toThrow(/between 1 and 3/);
    const extracted = await extractPdfPages(created.bytes, "2-3");
    expect(extracted.pageCount).toBe(2);
    expect((await inspectPdf(extracted.bytes)).pages[0]).toMatchObject({
      width: 300,
      height: 600,
    });
    const rotated = await rotatePdfPages(extracted.bytes, {
      pages: "1",
      degrees: 90,
    });
    expect((await inspectPdf(rotated.bytes)).pages[0]?.rotation).toBe(90);
    const reordered = await reorderPdfPages(extracted.bytes, [2, 1]);
    expect(reordered.pageCount).toBe(2);
    const rejected = await inspectPdf(pdfBytes).catch((error) => error.code);
    expect(rejected).toBe("PASSWORD_PROTECTED");
    expect(() =>
      validatePdfBytes(new TextEncoder().encode("not a pdf")),
    ).toThrow();
  });

  it("inspects WAV metadata and trims PCM WAV", () => {
    const wav = createTestWav(
      Array.from({ length: 8000 }, (_, index) => (index % 100) - 50),
      8000,
      1,
      16,
    );
    const info = inspectMedia(wav, { name: "tone.wav" });
    expect(info).toMatchObject({
      format: "wav",
      kind: "audio",
      durationSec: 1,
      audio: { codec: "PCM", sampleRate: 8000, channels: 1, bitDepth: 16 },
    });
    expect(info.bitrate).toBe(128000);
    const trimmed = trimWav(wav, { startSec: 0.25, endSec: 0.75 });
    expect(trimmed.durationSec).toBeCloseTo(0.5);
    expect(inspectMedia(trimmed.bytes).durationSec).toBeCloseTo(0.5);
    expect(() => trimWav(wav, { startSec: 0.8, endSec: 0.2 })).toThrow(/range/);
    expect(() => inspectMedia(new Uint8Array([1, 2, 3]))).toThrow();
  });
});

describe("Phase 2 batch engine", () => {
  it("supports controlled parallelism, partial success, item progress and retries", async () => {
    let active = 0;
    let peak = 0;
    const progressEvents: number[] = [];
    const result = await runBatch({
      items: [
        { id: "a", fail: false },
        { id: "b", fail: true },
        { id: "c", fail: false },
        { id: "d", fail: false },
      ],
      idOf: (item) => item.id,
      concurrency: 2,
      process: async (item, context) => {
        active++;
        peak = Math.max(peak, active);
        context.reportProgress(0.5);
        await new Promise((resolve) => setTimeout(resolve, 5));
        active--;
        if (item.fail)
          throw {
            code: "BAD_FILE",
            message: "Corrupted file",
            retryable: false,
          };
        return item.id.toUpperCase();
      },
      onProgress: (progress) => progressEvents.push(progress.percent),
    });
    expect(peak).toBeLessThanOrEqual(2);
    expect(result.summary).toMatchObject({
      total: 4,
      completed: 3,
      failed: 1,
      partialSuccess: true,
    });
    expect(result.items.find((item) => item.id === "b")?.error?.code).toBe(
      "BAD_FILE",
    );
    expect(result.items.find((item) => item.id === "a")?.output).toBe("A");
    expect(progressEvents[progressEvents.length - 1]).toBe(100);

    const retried = await retryFailedBatchItems(result, {
      process: (item) => `fixed-${item.id}`,
      concurrency: 1,
    });
    expect(retried.summary).toMatchObject({ completed: 4, failed: 0 });
    expect(retried.items.find((item) => item.id === "b")?.output).toBe(
      "fixed-b",
    );

    let attempts = 0;
    const retry = await runBatch({
      items: ["x"],
      maxRetries: 1,
      process: () => {
        attempts++;
        if (attempts === 1)
          throw { code: "TEMP", message: "Try again", retryable: true };
        return "ok";
      },
    });
    expect(retry.items[0]).toMatchObject({
      state: "completed",
      output: "ok",
      attempts: 2,
    });
  });

  it("cancels queued items and preserves completed partial results", async () => {
    const controller = new AbortController();
    const running = runBatch({
      items: [1, 2, 3, 4],
      concurrency: 1,
      signal: controller.signal,
      process: async (item, context) => {
        if (item === 1) return item * 2;
        return new Promise((_resolve, reject) => {
          context.signal.addEventListener("abort", () =>
            reject({ code: "CANCELLED", message: "aborted", retryable: false }),
          );
        });
      },
    });
    setTimeout(() => controller.abort(), 20);
    const partial = await running;
    expect(partial.cancelled).toBe(true);
    expect(partial.items[0]?.state).toBe("completed");
    expect(partial.items[0]?.output).toBe(2);
    expect(partial.items[1]?.state).toBe("cancelled");
    expect(partial.items[2]?.state).toBe("cancelled");
    expect(partial.summary.partialSuccess).toBe(true);
  });
});

describe("Phase 2 runtime tracking and transfer store", () => {
  it("tracks lifecycle, progress and payload-free metrics", async () => {
    const runtime = createRuntime();
    const lifecycle: string[] = [];
    const result = await runtime.execute(
      "json_formatter",
      { text: '{"a":1}', mode: "format" },
      {
        environment: "node",
        randomUUID: () => "exec-1",
        onLifecycle: (state) => lifecycle.push(state),
      },
    );
    expect(result.state).toBe("completed");
    expect(lifecycle).toEqual([
      "validating",
      "preparing",
      "queued",
      "processing",
      "finalizing",
      "completed",
    ]);
    expect(runtime.history()).toHaveLength(1);
    expect(JSON.stringify(runtime.history())).not.toContain('"a"');
    expect(runtime.metrics()).toMatchObject({
      total: 1,
      completed: 1,
      failed: 0,
      byTool: { json_formatter: { total: 1, completed: 1 } },
    });
    const invalid = await runtime.execute(
      "json_formatter",
      { text: "{", mode: "format" },
      { environment: "node", randomUUID: () => "exec-2" },
    );
    expect(invalid.state).toBe("failed");
    expect(runtime.metrics().failed).toBe(1);
  });

  it("stores owned expiring transfers and discovers compatible tools", async () => {
    let now = 100;
    const store = createTransferStore({ now: () => now, defaultTtlMs: 1000 });
    const record = store.put({
      ownerId: "owner-a",
      sourceToolId: "word_counter",
      payload: { kind: "text", text: '{"a":1}', format: "json" },
    });
    expect(store.get(record.id, "owner-a")?.id).toBe(record.id);
    expect(store.get(record.id, "owner-b")).toBeNull();
    expect(store.delete(record.id, "owner-b")).toBe(false);
    const compatible = findCompatibleTools(record);
    expect(compatible.map((tool) => tool.toolId)).toContain("json_formatter");
    expect(compatible.every((tool) => tool.toolId !== "word_counter")).toBe(
      true,
    );
    now += 2000;
    expect(store.get(record.id, "owner-a")).toBeNull();
    expect(store.stats("owner-a").count).toBe(0);
  });
});
