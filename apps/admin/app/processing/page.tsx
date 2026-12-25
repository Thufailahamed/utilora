import type { Metadata } from "next";
import Link from "next/link";
import { registry } from "@utilora/tool-registry";
import { AdminShell } from "../components/admin-shell";
import { api, authorized } from "../actions";

export const metadata: Metadata = { title: "Processing engines" };
export const dynamic = "force-dynamic";

type Flag = { id: string; enabled: number };

type ProcessingSummary = {
  files: { active: number };
  jobs: { state: string; count: number }[];
  storageConfigured: boolean;
};

type EngineRow = {
  engine: string;
  tools: { id: string; name: string; category: string }[];
  workerCompatible: number;
  wasm: number;
  progress: number;
  localOnly: number;
  fileInput: number;
  maxFileBytes: number;
  environments: string[];
};

function buildEngineMatrix(): EngineRow[] {
  const rows = new Map<string, EngineRow>();
  for (const tool of registry) {
    const processing = tool.processing ?? {};
    const engine = processing.engine ?? "Inline JavaScript (registry)";
    const row = rows.get(engine) ?? {
      engine,
      tools: [],
      workerCompatible: 0,
      wasm: 0,
      progress: 0,
      localOnly: 0,
      fileInput: 0,
      maxFileBytes: 0,
      environments: [],
    };
    row.tools.push({ id: tool.id, name: tool.name, category: tool.category });
    if (processing.workerCompatible) row.workerCompatible += 1;
    if (processing.wasm) row.wasm += 1;
    if (processing.progress) row.progress += 1;
    if (processing.localOnly !== false) row.localOnly += 1;
    if (
      processing.fileInput ||
      tool.fields.some((field) => field.kind === "file")
    )
      row.fileInput += 1;
    row.maxFileBytes = Math.max(
      row.maxFileBytes,
      processing.maxFileBytes ??
        (tool.fields.some((field) => field.kind === "file") ? 1_000_000 : 0),
    );
    row.environments = [
      ...new Set([...row.environments, ...tool.environments]),
    ];
    rows.set(engine, row);
  }
  return [...rows.values()].sort((a, b) => b.tools.length - a.tools.length);
}

export default async function ProcessingAdminPage() {
  if (!(await authorized()))
    return (
      <AdminShell>
        <div />
      </AdminShell>
    );
  const engines = buildEngineMatrix();
  let summary: ProcessingSummary | null = null;
  let apiAvailable = true;
  let flags: Flag[] = [];
  try {
    summary = await api<ProcessingSummary>("processing");
    flags = await api<Flag[]>("feature-flags").catch(() => []);
  } catch {
    apiAvailable = false;
  }
  const imageTools = registry.filter((tool) => tool.category === "image");
  const imageEngines = new Set(
    imageTools.map((tool) => tool.processing?.engine ?? "image-engine"),
  );
  const imageWorkerCompatible = imageTools.filter(
    (tool) => tool.processing?.workerCompatible,
  ).length;
  const imageLocalOnly = imageTools.filter(
    (tool) => tool.processing?.localOnly !== false,
  ).length;
  const imageApiListed = imageTools.filter((tool) =>
    tool.platforms.includes("api"),
  ).length;
  const imageWasm = imageTools.filter((tool) => tool.processing?.wasm).length;
  const pdfTools = registry.filter((tool) => tool.category === "pdf");
  const pdfEngines = new Set(
    pdfTools.map((tool) => tool.processing?.engine ?? "pdf-engine"),
  );
  const flagById = new Map(flags.map((flag) => [flag.id, flag.enabled]));
  const pdfWorkerCompatible = pdfTools.filter(
    (tool) => tool.processing?.workerCompatible,
  ).length;
  const pdfLocalOnly = pdfTools.filter(
    (tool) => tool.processing?.localOnly !== false,
  ).length;
  const workerCount = registry.filter(
    (tool) => tool.processing?.workerCompatible,
  ).length;
  const fileToolCount = registry.filter(
    (tool) =>
      tool.processing?.fileInput ||
      tool.fields.some((field) => field.kind === "file"),
  ).length;
  const workerRuntimeCount = registry.filter((tool) =>
    tool.environments.includes("worker"),
  ).length;
  return (
    <AdminShell>
      <div className="page-head">
        <div>
          <p className="eyebrow">Platform</p>
          <h1>Processing engines</h1>
          <p>
            Engine availability derived from the canonical registry and live
            counts from the configured operator API. No file contents, inputs or
            user payloads are collected or displayed here.
          </p>
        </div>
        <span
          className={`badge ${apiAvailable ? "badge-success" : "badge-warning"}`}
        >
          {apiAvailable ? "API connected" : "API unavailable"}
        </span>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <span>Registry tools</span>
          <strong>{registry.length}</strong>
          <small>All have declared environments and contracts</small>
        </div>
        <div className="stat-card">
          <span>Registered engine families</span>
          <strong>{engines.length}</strong>
          <small>Grouped by shared processing engine</small>
        </div>
        <div className="stat-card">
          <span>Worker-compatible tools</span>
          <strong>{workerCount}</strong>
          <small>Declared workerCompatible in registry hints</small>
        </div>
        <div className="stat-card">
          <span>File-capable tools</span>
          <strong>{fileToolCount}</strong>
          <small>{workerRuntimeCount} tools declare the worker runtime</small>
        </div>
      </div>

      {apiAvailable && summary ? (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Live backend processing state</h2>
              <p>
                Aggregate counts from D1 for temporary files and processing
                jobs. No pending job is shown when there is no configured R2
                storage.
              </p>
            </div>
            <span
              className={`badge ${
                summary.storageConfigured ? "badge-success" : "badge-warning"
              }`}
            >
              {summary.storageConfigured
                ? "R2 storage configured"
                : "R2 storage not configured"}
            </span>
          </div>
          <div className="stat-grid">
            <div className="stat-card">
              <span>Active temporary files</span>
              <strong>{summary.files.active}</strong>
              <small>Owned, expiring uploads and outputs in R2 metadata</small>
            </div>
            <div className="stat-card">
              <span>Processing jobs recorded</span>
              <strong>
                {summary.jobs.reduce((total, item) => total + item.count, 0)}
              </strong>
              <small>
                {summary.jobs.length === 0
                  ? "No jobs created on this deployment"
                  : summary.jobs
                      .map((item) => `${item.state}: ${item.count}`)
                      .join(" · ")}
              </small>
            </div>
            <div className="stat-card">
              <span>Remote uploads</span>
              <strong>
                {summary.storageConfigured ? "Available" : "Disabled"}
              </strong>
              <small>
                Only for authorized API keys with file scopes; browser tools
                stay local-first
              </small>
            </div>
            <div className="stat-card">
              <span>Payload logging</span>
              <strong>Off</strong>
              <small>
                No file contents or tool inputs are stored in metrics
              </small>
            </div>
          </div>
        </section>
      ) : (
        <div className="callout callout-warning">
          <div>
            <strong>Operator API unavailable.</strong> The registry engine
            matrix is shown below, but live file/job counts could not be loaded
            from the configured API.
          </div>
        </div>
      )}

      <section className="panel" aria-labelledby="pdf-monitoring-heading">
        <div className="panel-head">
          <div>
            <h2 id="pdf-monitoring-heading">PDF toolkit monitoring</h2>
            <p>
              Derived from the canonical registry and the operator API feature
              flag rows. No PDF contents, filenames, passwords or extracted text
              are collected or displayed on this page.
            </p>
          </div>
          <span className="badge badge-success">
            {pdfTools.length} published PDF tools
          </span>
        </div>
        <div className="stat-grid">
          <div className="stat-card">
            <span>PDF engine families</span>
            <strong>{pdfEngines.size}</strong>
            <small>
              pdf-lib, PDF.js, Canvas, Tesseract.js, UTIF, docx, SheetJS,
              PptxGenJS
            </small>
          </div>
          <div className="stat-card">
            <span>Local-only PDF tools</span>
            <strong>
              {pdfLocalOnly}/{pdfTools.length}
            </strong>
            <small>
              {pdfWorkerCompatible} declare worker compatibility; heavy canvas
              tools run on the main thread
            </small>
          </div>
          <div className="stat-card">
            <span>Input limits</span>
            <strong>16 MB · 500 pages</strong>
            <small>
              Rendering {`≤`}100 pages/run, OCR {`≤`}50 pages/run, comparison{" "}
              {`≤`}100 pages/side, local office export tested up to 150
            </small>
          </div>
          <div className="stat-card">
            <span>OCR languages installed</span>
            <strong>1 (eng)</strong>
            <small>
              English model tested; additional tessdata_fast models require
              installation and testing
            </small>
          </div>
        </div>
        <div className="callout" style={{ marginTop: 12 }}>
          <div>
            <strong>Formats and processing boundaries.</strong> Inputs: PDF,
            JPEG, PNG, WebP, TIFF, sanitized SVG, plain text and a safe HTML
            subset. Outputs: PDF, JPG, PNG, WebP, TXT, DOCX, XLSX, PPTX, ZIP and
            PNG/JPG extracted images. HEIC to PDF, Word/Excel/PowerPoint to PDF,
            certificate-based digital signatures and non-English OCR models are
            not published in this build. Per-tool usage counts,
            completion/failure rates and processing durations are not collected
            by this deployment; only the aggregate file/job counts above are
            read from D1. Every PDF tool currently declares 1 execution credit;
            remote API execution still uses the existing credit reservation
            system.
          </div>
        </div>
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Scrollable PDF tool monitoring table"
          style={{ marginTop: 12 }}
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>PDF tool</th>
                <th>Engine</th>
                <th>Environments</th>
                <th>Local / remote</th>
                <th>Max file</th>
                <th>Credits</th>
                <th>Feature flag</th>
              </tr>
            </thead>
            <tbody>
              {pdfTools.map((tool) => {
                const flagValue = flagById.get(`tool_${tool.id}`);
                return (
                  <tr key={tool.id}>
                    <td>
                      <strong>{tool.name}</strong>
                      <div style={{ color: "var(--muted)", fontSize: 12 }}>
                        <code>{tool.id}</code> · /pdf/{tool.slug}
                      </div>
                    </td>
                    <td>{tool.processing?.engine ?? "pdf-engine"}</td>
                    <td>{tool.environments.join(", ")}</td>
                    <td>
                      {tool.processing?.localOnly !== false
                        ? "Local-first"
                        : "Remote permitted"}
                      {tool.platforms.includes("api")
                        ? " · API listed"
                        : " · no API"}
                    </td>
                    <td>
                      {tool.processing?.maxFileBytes
                        ? `${Math.round(tool.processing.maxFileBytes / (1024 * 1024))} MB`
                        : "Text input"}
                    </td>
                    <td>{tool.credits}</td>
                    <td>
                      {flagValue === 0 ? (
                        <span className="badge badge-warning">
                          tool_{tool.id} disabled
                        </span>
                      ) : flagValue === 1 ? (
                        <span className="badge badge-success">enabled</span>
                      ) : (
                        <span className="badge badge-neutral">
                          default (enabled)
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p style={{ marginTop: 10, color: "var(--muted)", fontSize: 13 }}>
          Authorized administrators can disable remote API/MCP execution for a
          PDF tool by setting the flag <code>tool_&lt;tool-id&gt;</code> (for
          example <code>tool_pdf_ocr</code>) to disabled on the{" "}
          <Link href="/feature-flags">Feature flags</Link> page. Local website
          tools are shipped in the static registry; disabling one for the public
          website requires a registry/feature-flag deployment change.
        </p>
      </section>

      <section className="panel" aria-labelledby="image-monitoring-heading">
        <div className="panel-head">
          <div>
            <h2 id="image-monitoring-heading">Image toolkit monitoring</h2>
            <p>
              Derived from the canonical registry and engine manifests. No image
              pixels, filenames, EXIF/GPS values, OCR text or AI inferences are
              collected or displayed on this page.
            </p>
          </div>
          <span className="badge badge-success">
            {imageTools.length} published image tools
          </span>
        </div>
        <div className="stat-grid">
          <div className="stat-card">
            <span>Image engine families</span>
            <strong>{imageEngines.size}</strong>
            <small>
              image-engine v2.0.0-phase4: Canvas/Skia, pure PNG/JPEG fallback,
              UTIF, gifuct-js/gifenc, lazy AVIF/MozJPEG/OxiPNG/libheif WASM,
              Tesseract.js multilingual OCR + OSD, local ONNX models
            </small>
          </div>
          <div className="stat-card">
            <span>Local-first tools</span>
            <strong>
              {imageLocalOnly}/{imageTools.length}
            </strong>
            <small>
              {imageWorkerCompatible} declare worker compatibility;{" "}
              {imageApiListed} listed for remote API execution (legacy
              image_resizer only)
            </small>
          </div>
          <div className="stat-card">
            <span>Lazy WASM / model tools</span>
            <strong>{imageWasm}</strong>
            <small>
              AVIF ~3.3 MB, MozJPEG ~246 KB, OxiPNG ~231 KB, HEIC WASM ~610 KB,
              OCR models/cores and local ONNX models (U²-Netp/MI-GAN/Swin2SR)
              load only when their tool runs
            </small>
          </div>
          <div className="stat-card">
            <span>Limits and boundaries</span>
            <strong>16 MB · 16 MP · 12,000 px</strong>
            <small>
              80/80 image tools published; HEIC→JPG/PNG use local libheif WASM;
              local U²-Netp/MI-GAN/Swin2SR neural models with explicit classical
              fallback; no cloud AI
            </small>
          </div>
        </div>
        <div className="callout" style={{ marginTop: 12 }}>
          <div>
            <strong>Per-tool monitoring and feature flags.</strong> This
            deployment does not collect per-tool usage, completion/failure rates
            or duration histograms (they would require privacy-reviewed
            telemetry and are intentionally not fabricated). Remote API/MCP
            execution for image tools can be disabled with per-tool flags (
            <code>tool_image_resizer</code>) on the Feature flags page; local
            browser tools ship in the static registry and require a
            registry/feature-flag deployment to disable. Presets:
            <code>PRESET_REGISTRY_VERSION 2026.12.21</code>; OCR: 12 installed
            tessdata_fast languages + OSD; credits: 1 per execution.
          </div>
        </div>
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Scrollable image tool monitoring table"
          style={{ marginTop: 12 }}
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Image tool</th>
                <th>Engine</th>
                <th>Environments</th>
                <th>Local / remote</th>
                <th>Max file</th>
                <th>Credits</th>
                <th>Feature flag</th>
              </tr>
            </thead>
            <tbody>
              {imageTools.map((tool) => {
                const flagValue = flagById.get(`tool_${tool.id}`);
                return (
                  <tr key={tool.id}>
                    <td>
                      <strong>{tool.name}</strong>
                      <div style={{ color: "var(--muted)", fontSize: 12 }}>
                        <code>{tool.id}</code> · /image/{tool.slug}
                      </div>
                    </td>
                    <td>{tool.processing?.engine ?? "image-engine"}</td>
                    <td>{tool.environments.join(", ")}</td>
                    <td>
                      {tool.processing?.localOnly !== false
                        ? "Local-first"
                        : "Remote permitted"}
                      {tool.platforms.includes("api")
                        ? " · API listed"
                        : " · no API"}
                    </td>
                    <td>
                      {tool.processing?.maxFileBytes
                        ? `${Math.round(tool.processing.maxFileBytes / (1024 * 1024))} MB`
                        : "—"}
                    </td>
                    <td>{tool.credits}</td>
                    <td>
                      {flagValue === 0 ? (
                        <span className="badge badge-warning">
                          tool_{tool.id} disabled
                        </span>
                      ) : flagValue === 1 ? (
                        <span className="badge badge-success">enabled</span>
                      ) : (
                        <span className="badge badge-neutral">
                          default (enabled)
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Engine matrix</h2>
            <p>
              Derived from canonical tool definitions. Engine versions are
              declared in package manifests and docs/processing library notes.
            </p>
          </div>
          <span className="badge badge-neutral">{engines.length} families</span>
        </div>
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Scrollable processing engine matrix"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Engine family</th>
                <th>Tools</th>
                <th>Environments</th>
                <th>Worker</th>
                <th>WASM</th>
                <th>Progress</th>
                <th>File input</th>
                <th>Max local file</th>
              </tr>
            </thead>
            <tbody>
              {engines.map((row) => (
                <tr key={row.engine}>
                  <td>
                    <strong>{row.engine}</strong>
                    <div style={{ color: "var(--muted)", fontSize: 12 }}>
                      {row.tools.map((tool) => tool.id).join(", ")}
                    </div>
                  </td>
                  <td>{row.tools.length}</td>
                  <td>{row.environments.join(", ")}</td>
                  <td>{row.workerCompatible}</td>
                  <td>{row.wasm}</td>
                  <td>{row.progress}</td>
                  <td>{row.fileInput}</td>
                  <td>
                    {row.maxFileBytes > 0
                      ? `${Math.round(row.maxFileBytes / (1024 * 1024))} MB`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Operational boundaries</h2>
            <p>What this page does and does not claim.</p>
          </div>
        </div>
        <dl className="kv">
          <dt>Processing statistics</dt>
          <dd>
            Engine availability is derived from repository source. Job and file
            counts are read from D1 when the API is configured; there is no
            fabricated uptime, latency, success-rate chart or cost figure.
          </dd>
          <dt>Heavy remote compute</dt>
          <dd>
            Not provisioned. Cloudflare Workers cannot run Canvas page
            rendering, Tesseract OCR model decoding or Office conversion; those
            workloads stay local in the browser/Node unless a dedicated isolated
            service is configured and approved.
          </dd>
          <dt>Image engine status</dt>
          <dd>
            80 image tools are implemented and published across conversion
            (including HEIC to JPG/PNG via local libheif/libde265 WASM),
            compression, resize/transform, editing, background/neural utilities
            (local U²-Netp segmentation, MI-GAN inpainting and Swin2SR 2×
            super-resolution with explicit classical fallbacks), creative,
            social and inspection/privacy groups. See
            docs/IMAGE_CAPABILITY_MATRIX.md.
          </dd>
          <dt>PDF engine status</dt>
          <dd>
            PDF compression, OCR, encryption, forms, annotations, visual
            signatures, secure rasterized redaction, repair, comparison and
            editable Office reconstruction are implemented in Phase 3. HEIC to
            PDF, Office to PDF, cryptographic signatures and extra OCR language
            models remain deferred or blocked as documented in
            docs/PDF_CAPABILITY_MATRIX.md.
          </dd>
          <dt>Ads compatibility</dt>
          <dd>
            Live ads remain disabled by default. Worker and preview CSP entries
            are compatible with the consent-gated advertising infrastructure.
          </dd>
        </dl>
      </section>
    </AdminShell>
  );
}
