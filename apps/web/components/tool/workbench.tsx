"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type DragEvent,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownUp,
  FileUp,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
  ArrowRight,
  CircleAlert,
  Download,
  Bookmark,
  Calculator,
  Trash2,
  X,
} from "lucide-react";
import type { Field } from "@utilora/tool-registry";
import {
  execute,
  preloadRegistry,
  type ExecutionState,
  type Result,
} from "@utilora/tool-runtime";
import {
  findCompatibleTools,
  prepareTransferInput,
  transferFromFile,
  type TransferPayload,
  type TransferRecord,
} from "@utilora/tool-transfer";
import type { FileValidationPolicy } from "@utilora/file-core";
import { saveItem, saveLocalFile } from "@/lib/workspace-db";
import { recordDownload, recordRecent } from "@/lib/local-store";
import { formatBytes } from "@/lib/format";
import { getToolIcon } from "@/lib/tool-icons";
import type { ToolUiConfig } from "@/lib/tool-ui";
import { unitNames } from "@/lib/unit-names";
import type { ClientTool } from "@/lib/client-tool";
import { getToolFilePolicy } from "@/lib/processing-policies";
import { webFiles } from "@/lib/processing-files";
import {
  createLocalTransfer,
  deleteLocalTransfer,
  readLocalTransfer,
} from "@/lib/transfer-client";
import { runToolInWorker, warmWorkerPool } from "@/lib/worker-client";
import { CopyButton } from "@/components/ui/copy-button";
import { useToast } from "@/components/ui/toast";
import { cx } from "@/components/ui/primitives";
import { ProcessingProgress } from "@/components/processing/progress";
import {
  FileSelection,
  pickedFileFromBytes,
  type PickedFile,
} from "@/components/processing/file-selection";
import { BatchProcessingPanel } from "@/components/processing/batch-panel";
import { getResultExport } from "./result-export";
import type { ResultFile, ResultFiles } from "./result-renderers";

const ImageWorkspace = dynamic(
  () =>
    import("@/components/processing/image-workspace").then(
      (module) => module.ImageWorkspace,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="processing-workspace-loading" role="status">
        Loading image workspace…
      </div>
    ),
  },
);

const PdfVisualTool = dynamic(
  () =>
    import("@/components/processing/pdf-visual-tool").then(
      (module) => module.PdfVisualTool,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="processing-workspace-loading" role="status">
        Loading PDF workspace…
      </div>
    ),
  },
);

const ToolResultView = dynamic(
  () => import("./result-renderers").then((module) => module.ToolResultView),
  {
    ssr: false,
    loading: () => (
      <div className="result-empty" role="status">
        Loading result…
      </div>
    ),
  },
);

const FinanceInsights = dynamic(
  () =>
    import("@/components/finance/finance-insights").then(
      (module) => module.FinanceInsights,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="result-empty" role="status">
        Loading financial breakdown…
      </div>
    ),
  },
);

function isPhase2ProcessingTool(tool: ClientTool) {
  return Boolean(tool.processing?.fileInput) && tool.id !== "sha256_checksum";
}

const PDF_IMAGE_EXAMPLE_NAMES: Record<string, string> = {
  pdf_jpg_to_pdf: "example.jpg",
  pdf_png_to_pdf: "example.png",
  pdf_webp_to_pdf: "example.webp",
  pdf_tiff_to_pdf: "example.tiff",
  pdf_svg_to_pdf: "example.svg",
  pdf_images_to_pdf: "example.png",
};

const IMAGE_EXAMPLE_NAMES: Record<string, string> = {
  jpg_to_png: "example.jpg",
  png_to_jpg: "example.png",
  webp_to_jpg: "example.webp",
  webp_to_png: "example.webp",
  jpg_to_webp: "example.jpg",
  png_to_webp: "example.png",
  avif_to_jpg: "example.avif",
  avif_to_png: "example.avif",
  jpg_to_avif: "example.jpg",
  png_to_avif: "example.png",
  svg_to_png: "example.svg",
  svg_to_jpg: "example.svg",
  tiff_to_jpg: "example.tiff",
  tiff_to_png: "example.tiff",
  bmp_to_png: "example.bmp",
  heic_to_jpg: "example.heic",
  heic_to_png: "example.heic",
  compress_jpg: "example.jpg",
  compress_png: "example.png",
  compress_webp: "example.webp",
  compress_avif: "example.avif",
  compress_gif: "example.gif",
  progressive_jpeg: "example.jpg",
  image_remove_metadata: "example.jpg",
  image_compress_to_size: "example.jpg",
  image_inspector: "example.jpg",
  image_ocr: "ocr-example.png",
};

function exampleFileName(tool: ClientTool) {
  if (PDF_IMAGE_EXAMPLE_NAMES[tool.id])
    return PDF_IMAGE_EXAMPLE_NAMES[tool.id]!;
  if (IMAGE_EXAMPLE_NAMES[tool.id]) return IMAGE_EXAMPLE_NAMES[tool.id]!;
  if (tool.category === "pdf") return "example.pdf";
  if (tool.category === "image") return "example.png";
  if (tool.id === "archive_zip_inspector") return "example.zip";
  if (tool.category === "video") return "example.wav";
  return "example-file";
}

const MULTI_FILE_TOOL_LIMITS: Record<string, { min: number; max: number }> = {
  archive_zip_creator: { min: 1, max: 20 },
  tar_creator: { min: 1, max: 20 },
  targz_creator: { min: 1, max: 20 },
  file_checksum: { min: 1, max: 20 },
  file_checksum_verifier: { min: 1, max: 20 },
  binary_file_compare: { min: 2, max: 2 },
  duplicate_file_finder: { min: 2, max: 20 },
  bulk_file_renamer: { min: 1, max: 20 },
  file_name_cleaner: { min: 1, max: 20 },
  file_name_case_converter: { min: 1, max: 20 },
  file_extension_renamer: { min: 1, max: 20 },
  file_list_generator: { min: 1, max: 20 },
  file_size_analyzer: { min: 1, max: 20 },
  file_joiner: { min: 1, max: 100 },
  pdf_merge: { min: 2, max: 30 },
  pdf_insert_pages: { min: 1, max: 2 },
  pdf_compare: { min: 2, max: 2 },
  pdf_images_to_pdf: { min: 1, max: 100 },
  bulk_image_compressor: { min: 1, max: 20 },
  optimize_images_for_web: { min: 1, max: 20 },
  bulk_image_resizer: { min: 1, max: 20 },
  social_media_resizer: { min: 1, max: 20 },
  photo_collage: { min: 1, max: 9 },
  image_combine: { min: 2, max: 9 },
  image_compare: { min: 2, max: 2 },
};

function usesFilesField(tool: ClientTool) {
  return tool.fields.some(
    (field) => field.key === "files" && field.kind === "file",
  );
}

function buildPhase2Initial(
  tool: ClientTool,
  policy: FileValidationPolicy,
): { inputs: Record<string, unknown>; files: PickedFile[] } {
  const inputs: Record<string, unknown> = {
    ...(tool.example as Record<string, unknown>),
  };
  let files: PickedFile[] = [];
  if (usesFilesField(tool)) {
    const raw = Array.isArray(inputs.files)
      ? (inputs.files as { name?: string; bytes?: number[] | Uint8Array }[])
      : [];
    files = raw.map((entry, index) =>
      pickedFileFromBytes(
        Uint8Array.from(entry.bytes ?? []),
        entry.name || `file-${index + 1}.bin`,
        policy,
        { source: "example" },
      ),
    );
    inputs.files = files.map((file) => ({
      name: file.name,
      bytes: file.bytes,
    }));
  } else {
    const fileField = tool.fields.find((field) => field.kind === "file");
    const raw = fileField ? inputs[fileField.key] : undefined;
    if (fileField && (Array.isArray(raw) || raw instanceof Uint8Array)) {
      const picked = pickedFileFromBytes(
        Uint8Array.from(raw as number[]),
        exampleFileName(tool),
        policy,
        { source: "example" },
      );
      files = [picked];
      inputs[fileField.key] = picked.bytes;
    }
  }
  return { inputs, files };
}

function asOutputRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function stripBinaryForSave(value: unknown, depth = 0): unknown {
  if (depth > 10) return undefined;
  if (value instanceof Uint8Array) return undefined;
  if (Array.isArray(value)) {
    if (value.length > 256 && typeof value[0] === "number") return undefined;
    return value.map((item) => stripBinaryForSave(item, depth + 1));
  }
  if (value && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(
      value as Record<string, unknown>,
    )) {
      if (key === "bytes") continue;
      const next = stripBinaryForSave(item, depth + 1);
      if (next !== undefined) output[key] = next;
    }
    return output;
  }
  return value;
}

function buildResultTransferPayload(
  resultOutput: unknown,
  files: ResultFiles,
): TransferPayload | null {
  const out = asOutputRecord(resultOutput);
  const file =
    files.output ??
    (typeof out.fileId === "string" ? files[out.fileId] : undefined);
  if (file)
    return transferFromFile({
      name: file.name,
      mime: file.mime,
      bytes: file.bytes,
    });
  if (typeof out.json === "string")
    return { kind: "text", text: out.json, format: "json" };
  if (typeof out.csv === "string")
    return { kind: "text", text: out.csv, format: "csv" };
  if (typeof out.text === "string")
    return { kind: "text", text: out.text, format: "txt" };
  if (typeof out.result === "string")
    return { kind: "text", text: out.result, format: "txt" };
  if (Object.keys(out).length > 0) return { kind: "json", value: out };
  return null;
}

const stageLabels: Record<ExecutionState, string> = {
  validating: "Checking your input…",
  preparing: "Preparing the tool…",
  processing: "Processing locally…",
  completed: "Finishing…",
  failed: "Something went wrong",
  cancelled: "Cancelling…",
  "timed-out": "Timed out",
};

const unitFamilies: { label: string; units: string[] }[] = [
  { label: "Length", units: ["m", "km", "cm", "mm", "mi", "ft", "in"] },
  { label: "Mass", units: ["kg", "g", "lb", "oz"] },
  { label: "Temperature", units: ["C", "F", "K"] },
];

function unitFamily(unit: string) {
  return unitFamilies.find((family) => family.units.includes(unit))?.label;
}

function friendlyRuntimeError(toolId: string, code: string, message: string) {
  if (code === "INPUT_LIMIT")
    return "The input is too large for this tool. Shorten it and try again.";
  if (code === "OUTPUT_LIMIT")
    return "The result is too large to display safely. Reduce the input size.";
  if (code === "TIMEOUT")
    return "The tool took too long and was stopped. Try a smaller input.";
  if (code === "INVALID_INPUT")
    return "Some inputs are missing or invalid. Check the highlighted fields.";
  if (toolId === "json_formatter")
    return "That is not valid JSON. Check brackets, quotes, commas and trailing commas.";
  if (toolId === "base64_converter")
    return "The input is not valid Base64 for this mode. Check characters and = padding.";
  if (toolId === "url_converter")
    return "The input contains an invalid percent-encoding sequence.";
  if (toolId === "unit_converter")
    return "Choose units from the same measurement family and a temperature at or above absolute zero.";
  if (toolId === "csv_inspector")
    return "The CSV could not be parsed. Check quotes, commas and delimiters.";
  if (toolId === "image_inspector")
    return "Unsupported or invalid image. Choose a PNG, GIF or JPEG file.";
  if (toolId === "percentage_calculator")
    return "Percentage change needs a non-zero starting value.";
  return (
    message ||
    "The tool could not process this input. Check the values and try again."
  );
}

function fieldId(toolId: string, key: string) {
  return `field-${toolId}-${key}`;
}

function optionLabel(config: ToolUiConfig, key: string, value: string) {
  return config.optionLabels?.[key]?.[value] ?? value;
}

export function ToolWorkbench({
  tool,
  config,
}: {
  tool: ClientTool;
  config: ToolUiConfig;
}) {
  const phase2 = isPhase2ProcessingTool(tool);
  const filePolicy = getToolFilePolicy(tool.id);
  const initialRef = useRef<{
    inputs: Record<string, unknown>;
    files: PickedFile[];
  } | null>(null);
  if (!initialRef.current)
    initialRef.current = phase2
      ? buildPhase2Initial(tool, filePolicy)
      : { inputs: { ...(tool.example as Record<string, unknown>) }, files: [] };
  const [inputs, setInputs] = useState<Record<string, unknown>>(
    initialRef.current.inputs,
  );
  const [pickedFiles, setPickedFiles] = useState<PickedFile[]>(
    initialRef.current.files,
  );
  const [resultFiles, setResultFiles] = useState<ResultFiles>({});
  const [progressValue, setProgressValue] = useState<number | null>(null);
  const [usedWorker, setUsedWorker] = useState(false);
  const [transferRecord, setTransferRecord] = useState<TransferRecord | null>(
    null,
  );
  const [transferBusy, setTransferBusy] = useState(false);
  const [transferApplied, setTransferApplied] = useState(false);
  const [broughtName, setBroughtName] = useState("");
  const router = useRouter();
  const [fileInfo, setFileInfo] = useState<{
    key: string;
    name: string;
    size: number;
    type: string;
  } | null>(null);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [localFileSaved, setLocalFileSaved] = useState(false);
  const [result, setResult] = useState<{
    output: unknown;
    durationMs: number;
    at: number;
    /** The inputs this output belongs to. */
    inputs: Record<string, unknown>;
    /** The opening example, worked out without the visitor asking. */
    sample: boolean;
  } | null>(null);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = useState("");
  const [stage, setStage] = useState<ExecutionState | null>(null);
  const [busy, setBusy] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const resultChunkRef = useRef(false);
  const finance = Boolean(config.calculator?.finance);
  // Calculators open with their example worked out.
  const live = finance || tool.category === "calculators";
  const sliderRunRef = useRef(false);
  const sampleRunRef = useRef(live);
  function warmResultChunk() {
    if (resultChunkRef.current) return;
    resultChunkRef.current = true;
    void import("./result-renderers");
    if (workerEligible) warmWorkerPool();
  }
  const resultPanel = useRef<HTMLElement>(null);
  const ToolIcon = live ? Calculator : getToolIcon(tool.id);
  useEffect(() => {
    const panel = resultPanel.current;
    if (!result || result.sample || !panel || config.calculator?.finance)
      return;
    const top = panel.getBoundingClientRect().top;
    if (top < 68 || top > window.innerHeight - 180) {
      panel.focus({ preventScroll: true });
      panel.scrollIntoView({ block: "start" });
    }
  }, [result, config.calculator?.finance]);

  const { notify } = useToast();
  const [transferSourceName, setTransferSourceName] = useState("another tool");
  const workerEligible =
    !phase2 &&
    tool.id !== "sha256_checksum" &&
    tool.id !== "image_inspector" &&
    !tool.fields.some((field) => field.kind === "file");
  useEffect(() => {
    const sourceId = transferRecord?.sourceToolId;
    if (!sourceId) {
      setTransferSourceName("another tool");
      return;
    }
    let active = true;
    void import("@utilora/tool-registry")
      .then(({ getTool }) => {
        if (active)
          setTransferSourceName(getTool(sourceId)?.name ?? "another tool");
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [transferRecord?.sourceToolId]);

  useEffect(() => {
    setHydrated(true);
    recordRecent(tool.id);
  }, [tool.id]);

  useEffect(() => {
    // Warm lazy execution/result chunks after hydration so a visited tool also
    // works offline through the service-worker static-asset cache.
    let active = true;
    const timer = window.setTimeout(() => {
      if (workerEligible) warmWorkerPool();
      const warm = Promise.all([
        preloadRegistry(),
        import("./result-renderers"),
        import("@/components/processing/image-workspace"),
        config.visual && config.visual !== "image-workspace"
          ? import("@/components/processing/pdf-visual-tool")
          : Promise.resolve(),
      ]);
      void warm
        .then(() => {
          if (active) document.documentElement.dataset.toolWarmed = "true";
        })
        .catch(() => undefined);
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [config.visual, workerEligible]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const id = new URLSearchParams(window.location.search).get("transfer");
    if (!id) return;
    const record = readLocalTransfer(id);
    if (!record) return;
    if (record.sourceToolId !== null) {
      setTransferRecord(record);
      return;
    }
    // No source tool: the visitor chose this file and this job on the PDF
    // page, which is the confirmation. Load it once and drop the reference.
    deleteLocalTransfer(record.id);
    setBroughtName(
      record.payload.kind === "files"
        ? record.payload.files.length === 1
          ? record.payload.files[0]!.name
          : `${record.payload.files.length} files`
        : (record.payload.label ?? "Your file"),
    );
    void applyIncomingTransfer(record);
  }, [tool.id]);

  const batchEligible =
    phase2 &&
    tool.id !== "archive_zip_creator" &&
    (!config.visual || config.visual === "image-workspace") &&
    ![
      "pdf_protect",
      "pdf_unlock",
      "pdf_ocr",
      "pdf_fill_forms",
      "pdf_sign",
      "pdf_edit_metadata",
      "pdf_add_watermark",
      "pdf_add_header_footer",
      "pdf_compare",
      "pdf_export",
      "image_cropper",
      "circle_crop",
      "image_remove_background",
      "image_change_background",
      "image_make_transparent",
      "image_remove_object",
      "image_pixelate",
      "image_blur_face",
      "image_watermark",
      "image_add_text",
      "image_add_border",
      "image_rounded_corners",
      "meme_generator",
      "passport_photo",
      "youtube_thumbnail",
      "profile_picture",
      "image_ocr",
      "image_inspector",
      "image_palette",
      "image_compare",
      "image_to_base64",
      "image_split_grid",
      "instagram_grid",
      "favicon_generator",
      "image_dpi",
    ].includes(tool.id) &&
    tool.fields.some((field) => field.key === "bytes");

  function freshPhase2State() {
    return buildPhase2Initial(tool, filePolicy);
  }

  const clean = () => {
    setError("");
    setFieldErrors({});
    setStatusMessage("");
  };

  function update(key: string, value: unknown) {
    clean();
    sampleRunRef.current = false;
    // A slider keeps the last result in place until the next one is ready.
    if (!sliderRunRef.current) setResult(null);
    setResultFiles({});
    setSaveMessage("");
    if (tool.id === "sha256_checksum") {
      // For SHA-256, providing text replaces any selected file bytes.
      setFileInfo(null);
      setLocalFileSaved(false);
      setInputs({ text: String(value) });
      return;
    }
    if (
      phase2 &&
      tool.id === "text_encoding_converter" &&
      key === "text" &&
      String(value).length > 0
    ) {
      setPickedFiles([]);
      setInputs((current) => {
        const next: Record<string, unknown> = { ...current, text: value };
        delete next.bytes;
        delete next.fileId;
        return next;
      });
      return;
    }
    setInputs((current) => ({ ...current, [key]: value }));
  }

  function updateMany(patch: Record<string, unknown>) {
    clean();
    setResult(null);
    setResultFiles({});
    setSaveMessage("");
    setInputs((current) => ({ ...current, ...patch }));
  }

  function resetAll() {
    abortRef.current?.abort();
    if (phase2) {
      const fresh = freshPhase2State();
      setInputs(fresh.inputs);
      setPickedFiles(fresh.files);
    } else {
      sampleRunRef.current = live;
      setInputs({ ...(tool.example as Record<string, unknown>) });
      setPickedFiles([]);
    }
    setFileInfo(null);
    setLocalFileSaved(false);
    setResult(null);
    setResultFiles({});
    setProgressValue(null);
    setUsedWorker(false);
    setSaveMessage("");
    setStage(null);
    clean();
  }

  function loadExample(exampleInputs: Record<string, unknown>) {
    if (phase2) {
      resetAll();
      return;
    }
    abortRef.current?.abort();
    sliderRunRef.current = live;
    setInputs({ ...exampleInputs });
    setFileInfo(null);
    setLocalFileSaved(false);
    setResult(null);
    setResultFiles({});
    setProgressValue(null);
    setUsedWorker(false);
    setSaveMessage("");
    setStage(null);
    clean();
  }

  async function applyFile(key: string, file: File) {
    clean();
    if (file.size > 1_000_000) {
      setFieldErrors({
        [key]: "That file is larger than 1 MB. Choose a smaller file.",
      });
      setError("That file is larger than 1 MB. Choose a smaller file.");
      return;
    }
    let bytes: number[];
    try {
      bytes = [...new Uint8Array(await file.arrayBuffer())];
    } catch {
      setFieldErrors({
        [key]: "The file could not be read. Try choosing it again.",
      });
      return;
    }
    setInputs((current) => {
      const next = { ...current, [key]: bytes };
      if (tool.id === "sha256_checksum") delete next.text;
      return next;
    });
    setFileInfo({
      key,
      name: file.name,
      size: file.size,
      type: file.type || "application/octet-stream",
    });
    setLocalFileSaved(false);
    setResult(null);
    setSaveMessage("");
  }

  function handleFileInput(key: string, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void applyFile(key, file);
  }

  function handleDrop(key: string, event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragKey(null);
    const file = event.dataTransfer.files?.[0];
    if (file) void applyFile(key, file);
  }

  function clearFile(key: string) {
    clean();
    setFileInfo(null);
    setLocalFileSaved(false);
    setResult(null);
    setInputs((current) => {
      const next = { ...current };
      delete next[key];
      if (tool.id === "sha256_checksum") next.text = "";
      return next;
    });
  }

  async function saveSelectedFile(key: string) {
    const bytes = inputs[key];
    if (!fileInfo || !Array.isArray(bytes)) return;
    try {
      await saveLocalFile({
        name: fileInfo.name,
        mime: fileInfo.type,
        bytes: bytes.map(Number),
        toolId: tool.id,
      });
      setLocalFileSaved(true);
      notify(`${fileInfo.name} saved to local files.`);
    } catch (cause) {
      const message =
        cause instanceof Error
          ? cause.message
          : "The file could not be saved locally.";
      setFieldErrors({ [key]: message });
      notify(message, "error");
    }
  }

  function validate(): Record<string, string> {
    const errors: Record<string, string> = {};
    for (const field of tool.fields) {
      const value = inputs[field.key];
      if (field.kind === "number") {
        if (typeof value !== "number" || !Number.isFinite(value)) {
          errors[field.key] =
            `Enter a valid number for ${field.label.toLowerCase()}.`;
        }
      }
      if (field.kind === "select") {
        if (!field.options?.includes(String(value ?? ""))) {
          errors[field.key] =
            `Choose a valid option for ${field.label.toLowerCase()}.`;
        }
      }
    }
    if (phase2) {
      if (usesFilesField(tool)) {
        const limits = MULTI_FILE_TOOL_LIMITS[tool.id] ?? {
          min: 1,
          max: filePolicy.maxFiles ?? 20,
        };
        if (pickedFiles.length === 0) {
          errors.files =
            tool.id === "archive_zip_creator"
              ? "Add at least one file to create a ZIP archive."
              : "Choose at least one file first.";
        } else if (pickedFiles.length < limits.min) {
          errors.files =
            tool.id === "pdf_merge"
              ? "Choose at least two PDF files to merge."
              : tool.id === "pdf_compare"
                ? "Choose exactly two PDFs to compare (A then B)."
                : `Choose at least ${limits.min} file${limits.min === 1 ? "" : "s"}.`;
        } else if (pickedFiles.length > limits.max) {
          errors.files = `Choose at most ${limits.max} files for this tool.`;
        } else if (
          tool.id === "pdf_insert_pages" &&
          pickedFiles.length < 2 &&
          Number(inputs.blankPages ?? 0) < 1
        ) {
          errors.files =
            "Add a second PDF to insert or set Blank pages to at least 1.";
        } else if (pickedFiles.some((file) => !file.valid)) {
          const invalid = pickedFiles.find((file) => !file.valid);
          errors.files =
            invalid?.issues[0]?.message ??
            "Fix the highlighted file before running the tool.";
        } else if (
          tool.id === "archive_zip_creator" &&
          pickedFiles.some((file) => !file.name.trim())
        ) {
          errors.files = "Every archive entry needs a non-empty name.";
        }
      } else if (tool.fields.some((field) => field.key === "bytes")) {
        if (tool.id === "text_encoding_converter") {
          const hasText =
            typeof inputs.text === "string" && inputs.text.length > 0;
          if (!pickedFiles.length && !hasText) {
            errors.text = "Paste text or choose a text file.";
            errors.bytes = "Choose a text file or paste text above.";
          } else if (pickedFiles.length && hasText) {
            errors.text =
              "Use either pasted text or a text file, not both. Clear one first.";
          }
          if (pickedFiles[0] && !pickedFiles[0].valid)
            errors.bytes =
              pickedFiles[0].issues[0]?.message ??
              "The selected text file is not valid.";
        } else if (pickedFiles.length === 0) {
          errors.bytes = "Choose a file first.";
        } else if (!pickedFiles[0]!.valid) {
          errors.bytes =
            pickedFiles[0]!.issues[0]?.message ??
            "The selected file is not valid for this tool.";
        }
      }
    }
    if (
      tool.id === "percentage_calculator" &&
      inputs.mode === "change" &&
      inputs.a === 0
    ) {
      errors.a = "The starting value must not be 0 for percentage change.";
    }
    if (tool.id === "unit_converter" && !errors.from && !errors.to) {
      const fromFamily = unitFamily(String(inputs.from));
      const toFamily = unitFamily(String(inputs.to));
      if (fromFamily !== toFamily) {
        errors.to =
          "Choose a unit from the same measurement family as the source unit.";
      } else if (
        fromFamily === "Temperature" &&
        typeof inputs.value === "number" &&
        ((inputs.from === "K" && inputs.value < 0) ||
          (inputs.from === "C" && inputs.value < -273.15) ||
          (inputs.from === "F" && inputs.value < -459.67))
      ) {
        errors.value = "Temperature cannot be below absolute zero.";
      }
    }
    if (tool.id === "json_formatter" && !errors.text) {
      try {
        JSON.parse(String(inputs.text ?? ""));
      } catch {
        errors.text =
          "That does not look like valid JSON. Check brackets, quotes and commas.";
      }
    }
    if (
      tool.id === "base64_converter" &&
      inputs.mode !== "encode" &&
      !errors.text
    ) {
      const value = String(inputs.text ?? "");
      if (
        !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
          value,
        )
      ) {
        errors.text = "Enter valid standard Base64 with correct = padding.";
      }
    }
    if (
      tool.id === "url_converter" &&
      inputs.mode === "decode" &&
      !errors.text
    ) {
      try {
        decodeURIComponent(String(inputs.text ?? ""));
      } catch {
        errors.text =
          "This input contains an invalid percent-encoding sequence.";
      }
    }
    if (tool.id === "sha256_checksum") {
      const hasText = typeof inputs.text === "string";
      const hasBytes = Array.isArray(inputs.bytes);
      if (hasText === hasBytes) {
        errors.bytes = hasText
          ? "Clear the text first, or use the text input only."
          : "Type some text or choose a file.";
      }
    }
    if (
      !phase2 &&
      tool.id === "image_inspector" &&
      !Array.isArray(inputs.bytes) &&
      !errors.bytes
    ) {
      errors.bytes = "Choose a PNG, GIF or JPEG image first.";
    }
    if (tool.id === "qr_generator") {
      if (!String(inputs.text ?? "").trim())
        errors.text = "Enter text or a URL to encode.";
      if (
        typeof inputs.size !== "number" ||
        !Number.isInteger(inputs.size) ||
        inputs.size < 128 ||
        inputs.size > 1024
      )
        errors.size = "Choose a whole-number size from 128 to 1024 pixels.";
    }
    if (tool.id === "uuid_generator") {
      if (
        typeof inputs.count !== "number" ||
        !Number.isInteger(inputs.count) ||
        inputs.count < 1 ||
        inputs.count > 1000
      )
        errors.count = "Choose a whole number from 1 to 1000.";
    }
    if (
      !errors.bytes &&
      tool.id === "sha256_checksum" &&
      !pickedFiles.length &&
      !inputs.bytes
    ) {
      errors.bytes = "Choose a file first.";
    }
    return errors;
  }

  async function resolveResultFiles(
    output: unknown,
    sourceFiles: PickedFile[],
    legacyInfo: { name: string; type: string; bytes?: unknown } | null,
  ): Promise<ResultFiles> {
    const out = asOutputRecord(output);
    const files: ResultFiles = {};
    const input = sourceFiles[0];
    sourceFiles.forEach((file, index) => {
      files[`input-${index}`] = {
        bytes: file.bytes,
        name: file.name,
        mime: file.mime,
        format: file.format,
      };
    });
    if (input) {
      files.input = {
        bytes: input.bytes,
        name: input.name,
        mime: input.mime,
        format: input.format,
      };
    } else if (legacyInfo) {
      const raw = legacyInfo.bytes;
      const inputBytes = Array.isArray(raw)
        ? Uint8Array.from(raw.map(Number))
        : raw instanceof Uint8Array
          ? raw
          : null;
      if (inputBytes)
        files.input = {
          bytes: inputBytes,
          name: legacyInfo.name,
          mime: legacyInfo.type,
        };
    } else if (inputs.bytes instanceof Uint8Array) {
      files.input = {
        bytes: inputs.bytes,
        name: exampleFileName(tool),
        mime: "application/octet-stream",
      };
    }
    if (typeof out.fileId === "string") {
      const record = await webFiles.get(out.fileId);
      if (record) {
        const file: ResultFile = {
          bytes: record.bytes,
          name: String(out.filename ?? record.safeName),
          mime: record.mime,
          format: record.format,
        };
        files[out.fileId] = file;
        files.output = file;
      }
    } else if (Array.isArray(out.bytes)) {
      const bytes = Uint8Array.from(out.bytes.map(Number));
      const file: ResultFile = {
        bytes,
        name: String(out.filename ?? "result"),
        mime: String(out.mime ?? "application/octet-stream"),
        format: String(out.format ?? ""),
      };
      files.output = file;
    }
    return files;
  }

  async function run(options: { quiet?: boolean; sample?: boolean } = {}) {
    if (busy) return;
    clean();
    if (!options.quiet) setResult(null);
    setResultFiles({});
    setSaveMessage("");
    setProgressValue(null);
    setUsedWorker(false);
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setResult(null);
      setFieldErrors(errors);
      setError("Check the highlighted fields before running the tool.");
      const firstKey = Object.keys(errors)[0];
      if (firstKey && !options.quiet)
        document.getElementById(fieldId(tool.id, firstKey))?.focus();
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    window.dispatchEvent(
      new CustomEvent("utilora:ad-activity", { detail: { active: true } }),
    );
    setStage("validating");
    const canUseWorker =
      !phase2 &&
      tool.id !== "sha256_checksum" &&
      tool.id !== "image_inspector" &&
      !tool.fields.some((field) => field.kind === "file");
    let workerUsed = false;
    let finished = false;
    if (canUseWorker && typeof Worker !== "undefined") setUsedWorker(true);
    try {
      setStage("processing");
      let outcome: Result | null = null;
      if (canUseWorker) {
        try {
          const workerOutcome = await runToolInWorker(tool.id, inputs, {
            signal: controller.signal,
            timeoutMs: tool.timeoutMs + 3000,
            onProgress: ({ value }) => {
              if (typeof value === "number") setProgressValue(value);
            },
          });
          outcome = workerOutcome.result;
          workerUsed = workerOutcome.usedWorker;
          setUsedWorker(workerUsed);
          setStage("completed");
        } catch (workerError) {
          const code =
            workerError &&
            typeof workerError === "object" &&
            "code" in workerError
              ? String((workerError as { code?: unknown }).code ?? "")
              : "";
          if (controller.signal.aborted || code === "CANCELLED") {
            setStatusMessage(
              "Execution cancelled. Your inputs are still here.",
            );
            return;
          }
          throw workerError;
        }
      } else {
        outcome = await execute(tool.id, inputs, {
          environment: "browser",
          randomUUID: () => crypto.randomUUID(),
          signal: controller.signal,
          files: webFiles.executionFiles(),
          onState: setStage,
          onProgress: (value) => setProgressValue(value),
        });
      }
      if (outcome.state === "completed") {
        const resolved = await resolveResultFiles(
          outcome.output,
          pickedFiles,
          fileInfo
            ? { name: fileInfo.name, type: fileInfo.type, bytes: inputs.bytes }
            : null,
        );
        setResultFiles(resolved);
        finished = true;
        setResult({
          output: outcome.output,
          durationMs: outcome.durationMs,
          at: Date.now(),
          inputs,
          sample: options.sample ?? false,
        });
        setStatusMessage(
          workerUsed ? "Completed in a local Web Worker." : "Completed.",
        );
        if (!options.sample)
          window.dispatchEvent(
            new CustomEvent("utilora:tool-complete", {
              detail: { toolId: tool.id, categoryId: tool.category },
            }),
          );
      } else if (outcome.state === "cancelled") {
        setStatusMessage("Execution cancelled. Your inputs are still here.");
      } else {
        setError(
          friendlyRuntimeError(
            tool.id,
            outcome.error.code,
            outcome.error.message,
          ),
        );
        setStatusMessage("");
      }
    } catch (cause) {
      const code =
        cause && typeof cause === "object" && "code" in cause
          ? String((cause as { code?: unknown }).code ?? "EXECUTION_FAILED")
          : "EXECUTION_FAILED";
      if (controller.signal.aborted || code === "CANCELLED") {
        setStatusMessage("Execution cancelled. Your inputs are still here.");
      } else {
        setError(
          friendlyRuntimeError(
            tool.id,
            code,
            cause instanceof Error
              ? cause.message
              : "The tool could not run in this browser. Reload the page and try again.",
          ),
        );
      }
    } finally {
      if (!finished) setResult(null);
      setBusy(false);
      abortRef.current = null;
      window.dispatchEvent(
        new CustomEvent("utilora:ad-activity", { detail: { active: false } }),
      );
    }
  }

  useEffect(() => {
    if (!live || !hydrated || busy) return;
    if (!sliderRunRef.current && !sampleRunRef.current) return;
    const timer = window.setTimeout(
      () => {
        const sample = sampleRunRef.current;
        sliderRunRef.current = sampleRunRef.current = false;
        void run({ quiet: true, sample });
      },
      sampleRunRef.current ? 0 : 160,
    );
    return () => window.clearTimeout(timer);
    // Runs by itself for the opening example, a slider and a loaded example.
    // Typing stays explicit.
  }, [inputs, live, hydrated, busy]);

  function downloadResult() {
    if (!result) return;
    const file = resultFiles.output;
    if (file) {
      const blob = new Blob([file.bytes as unknown as BlobPart], {
        type: file.mime || "application/octet-stream",
      });
      const href = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = href;
      anchor.download = file.name;
      anchor.rel = "noopener";
      anchor.style.display = "none";
      // Attaching the anchor is required for reliable download dispatch in WebKit.
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(href), 1500);
      recordDownload({
        toolId: tool.id,
        toolName: tool.name,
        filename: file.name,
      });
      notify(`Downloaded ${file.name}.`);
      return;
    }
    const exp = getResultExport(tool.id, tool.slug, result.output, inputs);
    const blob = new Blob([exp.downloadContent], { type: exp.mime });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = exp.filename;
    anchor.rel = "noopener";
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(href), 1000);
    recordDownload({
      toolId: tool.id,
      toolName: tool.name,
      filename: exp.filename,
    });
    notify(`Downloaded ${exp.filename}.`);
  }

  async function saveResult() {
    if (!result) return;
    try {
      const value = phase2 ? stripBinaryForSave(result.output) : result.output;
      await saveItem(tool.id, tool.name, value);
      setSaveMessage(
        phase2
          ? "Saved result metadata to your local workspace. Binary outputs stay temporary until expiry or download."
          : "Saved in your local workspace.",
      );
      notify("Result saved to your workspace.");
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "Unable to save the result.";
      setSaveMessage(message);
      notify(message, "error");
    }
  }

  async function applyIncomingTransfer(record: TransferRecord) {
    setTransferBusy(true);
    clean();
    try {
      const prepared = await prepareTransferInput(
        record,
        tool.id,
        async (file) => {
          const stored = await webFiles.write(file.bytes, file.name, file.mime);
          return stored.id;
        },
      );
      if (!prepared) {
        notify("This result cannot be applied to this tool.", "error");
        return;
      }
      const nextInputs: Record<string, unknown> = {
        ...inputs,
        ...prepared.inputs,
      };
      let nextFiles: PickedFile[] = [];
      if (usesFilesField(tool)) {
        const sourceFiles =
          record.payload.kind === "file"
            ? [record.payload.file]
            : record.payload.kind === "files"
              ? record.payload.files
              : [];
        nextFiles = sourceFiles.map((file) =>
          pickedFileFromBytes(file.bytes, file.name, filePolicy, {
            mime: file.mime,
            source: "transfer",
          }),
        );
        if (nextFiles.length === 0) {
          notify(
            tool.id === "archive_zip_creator"
              ? "This transfer does not contain files for a ZIP archive."
              : "This transfer does not contain files for this tool.",
            "error",
          );
          return;
        }
        nextInputs.files = nextFiles.map((file) => ({
          name: file.name,
          bytes: file.bytes,
        }));
        delete nextInputs.fileId;
      } else if (prepared.files.length > 0) {
        const mapped = prepared.files[0]!;
        if (phase2) {
          nextFiles = [
            pickedFileFromBytes(
              mapped.file.bytes,
              mapped.file.name,
              filePolicy,
              {
                mime: mapped.file.mime,
                source: "transfer",
              },
            ),
          ];
          nextInputs.bytes = mapped.file.bytes;
          delete nextInputs.fileId;
          if (tool.id === "text_encoding_converter") delete nextInputs.text;
        } else {
          nextInputs.bytes = Array.from(mapped.file.bytes);
          setFileInfo({
            key: mapped.field,
            name: mapped.file.name,
            size: mapped.file.size,
            type: mapped.file.mime,
          });
          if (tool.id === "sha256_checksum") delete nextInputs.text;
        }
      } else if (phase2 && nextInputs.text !== undefined) {
        nextFiles = [];
        if (tool.id === "text_encoding_converter") {
          delete nextInputs.bytes;
          delete nextInputs.fileId;
        }
      }
      setInputs(nextInputs);
      if (
        readyToReplaceFiles(
          prepared.files.length > 0 ||
            (usesFilesField(tool) && nextFiles.length > 0),
        )
      )
        setPickedFiles(nextFiles);
      setResult(null);
      setResultFiles({});
      setStatusMessage("");
      setSaveMessage("");
      setTransferApplied(true);
      if (
        typeof window !== "undefined" &&
        window.location.search.includes("transfer=")
      ) {
        window.history.replaceState({}, "", window.location.pathname);
      }
      if (record.sourceToolId !== null)
        notify(
          "Applied the temporary result. Review the inputs, then run the tool.",
        );
    } catch (cause) {
      setBroughtName("");
      notify(
        cause instanceof Error
          ? cause.message
          : "The temporary result could not be applied.",
        "error",
      );
    } finally {
      setTransferBusy(false);
    }
  }

  function readyToReplaceFiles(hasFiles: boolean) {
    return phase2 && hasFiles;
  }

  function renderError(key: string) {
    const message = fieldErrors[key];
    if (!message) return null;
    return (
      <span className="field-error" id={`${fieldId(tool.id, key)}-error`}>
        {message}
      </span>
    );
  }

  function renderHint(key: string, hint?: string) {
    if (!hint) return null;
    return (
      <span className="field-hint" id={`${fieldId(tool.id, key)}-hint`}>
        {hint}
      </span>
    );
  }

  function describedBy(key: string, hint?: string) {
    return [
      hint ? `${fieldId(tool.id, key)}-hint` : "",
      fieldErrors[key] ? `${fieldId(tool.id, key)}-error` : "",
    ]
      .filter(Boolean)
      .join(" ");
  }

  function renderSegmentedField(field: Field) {
    const current = String(inputs[field.key] ?? "");
    const ui = config.fieldUi[field.key];
    return (
      <div className="segmented-field" key={field.key}>
        <span
          className="field-label"
          id={`${fieldId(tool.id, field.key)}-label`}
        >
          {field.label}
          {ui?.hint && <small>{ui.hint}</small>}
        </span>
        <div
          className="option-grid"
          role="group"
          aria-labelledby={`${fieldId(tool.id, field.key)}-label`}
        >
          {field.options?.map((option) => (
            <button
              key={option}
              type="button"
              id={
                fieldId(tool.id, field.key) +
                (option === field.options?.[0] ? "" : `-${option}`)
              }
              className="option-button"
              aria-pressed={current === option}
              onClick={() => update(field.key, option)}
            >
              <strong>{optionLabel(config, field.key, option)}</strong>
            </button>
          ))}
        </div>
        {renderError(field.key)}
      </div>
    );
  }

  function renderUnitSelect(field: Field) {
    const value = String(inputs[field.key] ?? "");
    const hint = config.fieldUi[field.key]?.hint;
    return (
      <div className="field" key={field.key}>
        <label className="field-label" htmlFor={fieldId(tool.id, field.key)}>
          {field.label}
        </label>
        <select
          id={fieldId(tool.id, field.key)}
          value={value}
          onChange={(event) => update(field.key, event.target.value)}
          aria-describedby={describedBy(field.key, hint) || undefined}
          aria-invalid={Boolean(fieldErrors[field.key]) || undefined}
        >
          {unitFamilies.map((family) => (
            <optgroup label={family.label} key={family.label}>
              {family.units.map((unit) => (
                <option key={unit} value={unit}>
                  {optionLabel(config, field.key, unit)} — {unitNames[unit]}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {renderHint(field.key, hint)}
        {renderError(field.key)}
      </div>
    );
  }

  function renderPhase2FileField(field: Field) {
    const ui = config.fieldUi[field.key];
    const errors = fieldErrors[field.key];
    if (field.key === "files" && usesFilesField(tool)) {
      const limits = MULTI_FILE_TOOL_LIMITS[tool.id] ?? { min: 1, max: 20 };
      return (
        <div className="field" key={field.key}>
          <FileSelection
            id={fieldId(tool.id, field.key)}
            label={field.label}
            hint={ui?.hint}
            policy={{ ...filePolicy, maxFiles: limits.max }}
            files={pickedFiles}
            multiple
            maxFiles={limits.max}
            allowRename={
              tool.id === "archive_zip_creator" ||
              tool.id === "pdf_images_to_pdf" ||
              tool.id === "pdf_merge" ||
              tool.category === "image"
            }
            allowReorder
            allowPaste={
              tool.id === "archive_zip_creator" ||
              tool.id === "pdf_images_to_pdf" ||
              tool.category === "image"
            }
            allowDirectory={
              tool.id === "archive_zip_creator" ||
              tool.id === "pdf_images_to_pdf" ||
              tool.category === "image"
            }
            disabled={busy}
            invalid={Boolean(errors)}
            describedBy={
              errors ? `${fieldId(tool.id, field.key)}-error` : undefined
            }
            onChange={(next) => {
              clean();
              setResult(null);
              setResultFiles({});
              setSaveMessage("");
              setPickedFiles(next);
              setInputs((current) => ({
                ...current,
                files: next.map((file) => ({
                  name: file.name,
                  bytes: file.bytes,
                })),
              }));
            }}
          />
          {errors && (
            <span
              className="field-error"
              id={`${fieldId(tool.id, field.key)}-error`}
            >
              {errors}
            </span>
          )}
        </div>
      );
    }
    const optional = tool.id === "text_encoding_converter";
    return (
      <div className="field" key={field.key}>
        <FileSelection
          id={fieldId(tool.id, field.key)}
          label={optional ? `${field.label} (optional)` : field.label}
          hint={ui?.hint}
          policy={filePolicy}
          files={pickedFiles}
          disabled={busy}
          invalid={Boolean(errors)}
          allowPaste
          describedBy={
            errors ? `${fieldId(tool.id, field.key)}-error` : undefined
          }
          onChange={(next) => {
            clean();
            setResult(null);
            setResultFiles({});
            setSaveMessage("");
            setPickedFiles(next);
            setInputs((current) => {
              const updated = { ...current };
              if (next[0]) {
                updated.bytes = next[0].bytes;
                delete updated.fileId;
                if (tool.id === "text_encoding_converter") delete updated.text;
              } else {
                delete updated.bytes;
                delete updated.fileId;
              }
              return updated;
            });
          }}
        />
        {errors && (
          <span
            className="field-error"
            id={`${fieldId(tool.id, field.key)}-error`}
          >
            {errors}
          </span>
        )}
      </div>
    );
  }

  function renderFileField(field: Field) {
    const ui = config.fieldUi[field.key];
    const hasExampleBytes = Array.isArray(inputs[field.key]) && !fileInfo;
    const isSelected = fileInfo?.key === field.key;
    const accept =
      tool.id === "image_inspector"
        ? "image/png,image/gif,image/jpeg"
        : undefined;
    const described = describedBy(field.key, ui?.hint);
    return (
      <div className="field" key={field.key}>
        <span
          className="field-label"
          id={`${fieldId(tool.id, field.key)}-label`}
        >
          {field.label}
          <small>
            {tool.id === "sha256_checksum"
              ? "optional, replaces text"
              : "max 1 MB"}
          </small>
        </span>
        {isSelected ? (
          <div className="selected-file">
            <span className="selected-file-icon" aria-hidden="true">
              <FileUp size={18} />
            </span>
            <span className="selected-file-copy">
              <strong>{fileInfo?.name}</strong>
              <span>
                {formatBytes(fileInfo?.size ?? 0)} · {fileInfo?.type}
              </span>
            </span>
            <span className="file-actions">
              {!localFileSaved ? (
                <button
                  type="button"
                  className="button button-secondary button-small"
                  onClick={() => void saveSelectedFile(field.key)}
                >
                  Save locally
                </button>
              ) : (
                <span className="badge badge-success">Saved locally</span>
              )}
              <button
                type="button"
                className="icon-button icon-button-small"
                aria-label="Remove selected file"
                onClick={() => clearFile(field.key)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </span>
          </div>
        ) : (
          <>
            <div
              className={cx("dropzone", dragKey === field.key && "is-dragging")}
              onDragOver={(event) => {
                event.preventDefault();
                setDragKey(field.key);
              }}
              onDragLeave={() =>
                setDragKey((current) =>
                  current === field.key ? null : current,
                )
              }
              onDrop={(event) => handleDrop(field.key, event)}
            >
              <input
                id={fieldId(tool.id, field.key)}
                type="file"
                accept={accept}
                aria-labelledby={`${fieldId(tool.id, field.key)}-label`}
                aria-describedby={described}
                aria-invalid={Boolean(fieldErrors[field.key]) || undefined}
                onChange={(event) => handleFileInput(field.key, event)}
              />
              <span className="dropzone-icon" aria-hidden="true">
                <FileUp size={20} />
              </span>
              <strong>Drop a file here or click to choose</strong>
              <span>
                {ui?.hint ?? "Files are processed locally in your browser."}
              </span>
            </div>
            {hasExampleBytes && (
              <div className="row-between" style={{ marginTop: 6 }}>
                <span className="status-line">
                  {tool.id === "image_inspector"
                    ? "A small example GIF is loaded and ready — choose a file to replace it."
                    : "Example data is ready."}
                </span>
                <button
                  type="button"
                  className="button button-ghost button-small"
                  onClick={() => clearFile(field.key)}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  Clear example
                </button>
              </div>
            )}
          </>
        )}
        {renderError(field.key)}
      </div>
    );
  }

  function renderDataField(field: Field): ReactNode {
    if (phase2 && field.kind === "file") return renderPhase2FileField(field);
    if (field.kind === "file") return renderFileField(field);
    if (field.kind === "select" && tool.id === "unit_converter")
      return renderUnitSelect(field);
    const ui = config.fieldUi[field.key];
    const invalid = Boolean(fieldErrors[field.key]);
    let hint = ui?.hint;
    if (tool.id === "percentage_calculator") {
      const first = field.key === "a";
      if (inputs.mode === "of") hint = first ? "Percentage (%)" : "Amount";
      if (inputs.mode === "change")
        hint = first ? "Starting value" : "Final value";
      if (inputs.mode === "difference")
        hint = first ? "First value to compare" : "Second value to compare";
    }
    const described = describedBy(field.key, hint);
    const id = fieldId(tool.id, field.key);

    if (field.kind === "boolean") {
      const checked = Boolean(inputs[field.key]);
      return (
        <div className="field field-boolean" key={field.key}>
          <label className="boolean-toggle" htmlFor={id}>
            <input
              id={id}
              type="checkbox"
              checked={checked}
              onChange={(event) => update(field.key, event.target.checked)}
              aria-describedby={described || undefined}
              aria-invalid={invalid || undefined}
            />
            <span>
              <strong>{field.label}</strong>
              {hint ? <small>{hint}</small> : null}
            </span>
          </label>
          {renderError(field.key)}
        </div>
      );
    }

    if (field.kind === "number") {
      const display =
        typeof inputs[field.key] === "number" &&
        Number.isFinite(inputs[field.key])
          ? String(inputs[field.key])
          : typeof inputs[field.key] === "string"
            ? (inputs[field.key] as string)
            : "";
      return (
        <div className="field" key={field.key}>
          <label className="field-label" htmlFor={id}>
            {field.label}
            {renderHint(field.key, hint)}
          </label>
          <input
            id={id}
            type="number"
            inputMode="decimal"
            step="any"
            value={display}
            onChange={(event) =>
              update(
                field.key,
                event.target.value === "" ? "" : event.target.valueAsNumber,
              )
            }
            aria-describedby={described || undefined}
            aria-invalid={invalid || undefined}
            autoComplete="off"
          />
          {config.calculator?.finance &&
          ui?.min !== undefined &&
          ui?.max !== undefined ? (
            <input
              id={`${id}-range`}
              className="finance-range"
              type="range"
              min={ui.min}
              max={ui.max}
              step={ui.step ?? "any"}
              value={
                typeof inputs[field.key] === "number" &&
                Number.isFinite(inputs[field.key])
                  ? Math.min(
                      ui.max,
                      Math.max(ui.min, inputs[field.key] as number),
                    )
                  : ui.min
              }
              onChange={(event) => {
                sliderRunRef.current = true;
                update(field.key, event.target.valueAsNumber);
              }}
              aria-label={`${field.label} slider`}
              style={
                {
                  "--fill": `${Math.min(100, Math.max(0, ((Number(inputs[field.key]) - ui.min) / (ui.max - ui.min)) * 100 || 0))}%`,
                } as CSSProperties
              }
            />
          ) : null}
          {renderError(field.key)}
        </div>
      );
    }

    if (field.kind === "select") {
      return (
        <div className="field" key={field.key}>
          <label className="field-label" htmlFor={id}>
            {field.label}
            {renderHint(field.key, hint)}
          </label>
          <select
            id={id}
            value={String(inputs[field.key] ?? "")}
            onChange={(event) => update(field.key, event.target.value)}
            aria-describedby={described || undefined}
            aria-invalid={invalid || undefined}
          >
            {field.options?.map((option) => (
              <option key={option} value={option}>
                {optionLabel(config, field.key, option)}
              </option>
            ))}
          </select>
          {renderError(field.key)}
        </div>
      );
    }

    const common = {
      id,
      value: String(inputs[field.key] ?? ""),
      placeholder: ui?.placeholder,
      "aria-describedby": described || undefined,
      "aria-invalid": invalid || undefined,
      autoComplete: ui?.sensitive ? "new-password" : "off",
      spellCheck: false,
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        update(field.key, event.target.value),
    };
    return (
      <div className="field" key={field.key}>
        <label className="field-label" htmlFor={id}>
          {field.label}
          {renderHint(field.key, hint)}
        </label>
        {ui?.sensitive ? (
          <input type="password" {...common} />
        ) : ui?.singleLine ? (
          <input type="text" {...common} />
        ) : (
          <textarea
            {...common}
            rows={ui?.rows ?? 4}
            className={config.layout === "code" ? "textarea-code" : undefined}
          />
        )}
        {renderError(field.key)}
      </div>
    );
  }

  const segmentedFields = tool.fields.filter(
    (field) => field.kind === "select" && config.modeFields.includes(field.key),
  );
  const hiddenFieldKeys = new Set(config.hideFields ?? []);
  const dataFields = tool.fields.filter(
    (field) =>
      !segmentedFields.some((item) => item.key === field.key) &&
      !hiddenFieldKeys.has(field.key),
  );
  const resultExport = result
    ? getResultExport(tool.id, tool.slug, result.output, inputs)
    : null;
  const exampleCount = config.examples.length;
  const hasExample =
    !phase2 && JSON.stringify(inputs) === JSON.stringify(tool.example);
  const transferPayload = result
    ? buildResultTransferPayload(result.output, resultFiles)
    : null;
  const compatibleTransferTargets =
    result && transferPayload
      ? findCompatibleTools({
          id: "preview",
          ownerId: "preview",
          sourceToolId: tool.id,
          createdAt: 0,
          expiresAt: 0,
          payload: transferPayload,
        })
      : [];
  // Prioritize PDF handoff for image results, then keep the remaining list short.
  const transferTargets = [
    ...compatibleTransferTargets.filter((target) =>
      target.href.startsWith("/pdf/"),
    ),
    ...compatibleTransferTargets.filter(
      (target) => !target.href.startsWith("/pdf/"),
    ),
  ].slice(0, 8);

  function openTransferTarget(target: { toolId: string; href: string }) {
    if (!transferPayload) return;
    const record = createLocalTransfer(transferPayload, tool.id);
    router.push(`${target.href}?transfer=${encodeURIComponent(record.id)}`);
  }

  return (
    <div
      className={cx(
        "tool-workbench",
        tool.id === "text_diff" && "tool-workbench-wide",
        config.visual && "tool-workbench-stacked",
      )}
    >
      {broughtName && (
        <p className="tool-brought" role="status">
          <span>
            Loaded <b>{broughtName}</b>. Set the options, then run it.
          </span>
          <Link href={`/${tool.category}`}>Choose another job</Link>
        </p>
      )}
      {transferRecord && !transferApplied && (
        <div
          className="callout callout-accent"
          role="region"
          aria-label="Temporary result transfer"
          style={{ gridColumn: "1 / -1" }}
        >
          <div>
            <strong>Temporary result ready from {transferSourceName}</strong>
            <p style={{ marginTop: 4 }}>
              A local temporary transfer reference is available. It expires
              automatically and never leaves this browser. Apply it below or
              dismiss it.
            </p>
            <div
              className="row"
              style={{ marginTop: 9, flexWrap: "wrap", gap: 8 }}
            >
              <button
                type="button"
                className="button button-primary button-small"
                onClick={() => void applyIncomingTransfer(transferRecord)}
                disabled={transferBusy}
              >
                {transferBusy ? "Applying…" : "Apply to this tool"}
              </button>
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={() => {
                  deleteLocalTransfer(transferRecord.id);
                  setTransferRecord(null);
                }}
                disabled={transferBusy}
              >
                Dismiss transfer
              </button>
            </div>
          </div>
        </div>
      )}
      <form
        className="tool-panel"
        onSubmit={(event) => {
          event.preventDefault();
          void run();
        }}
        onPointerEnter={warmResultChunk}
        onFocus={warmResultChunk}
        noValidate
      >
        <div className="tool-panel-head">
          <div>
            <h2>{config.inputTitle}</h2>
            <p>{config.inputDescription}</p>
          </div>
          <button
            type="button"
            className="button button-ghost button-small"
            onClick={resetAll}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Reset
          </button>
        </div>

        <div className={config.visual ? "tool-editor" : undefined}>
          <div className="tool-form">
            {phase2 &&
              dataFields
                .filter((field) => field.kind === "file")
                .map(renderDataField)}
            {segmentedFields.map((field) => renderSegmentedField(field))}

            {tool.id === "unit_converter" ? (
              <>
                {dataFields
                  .filter((field) => field.key === "value")
                  .map((field) => renderDataField(field))}
                <div className="swap-row">
                  {dataFields
                    .filter((field) => field.key === "from")
                    .map((field) => renderDataField(field))}
                  <button
                    type="button"
                    className="icon-button swap-button"
                    aria-label="Swap units"
                    onClick={() => {
                      clean();
                      setResult(null);
                      setInputs((current) => ({
                        ...current,
                        from: current.to,
                        to: current.from,
                      }));
                    }}
                  >
                    <ArrowDownUp size={18} aria-hidden="true" />
                  </button>
                  {dataFields
                    .filter((field) => field.key === "to")
                    .map((field) => renderDataField(field))}
                </div>
              </>
            ) : (
              <div className="tool-fields">
                {dataFields
                  .filter((field) => !phase2 || field.kind !== "file")
                  .map(renderDataField)}
              </div>
            )}
          </div>
          {config.visual === "image-workspace" ? (
            <ImageWorkspace
              toolId={tool.id}
              toolName={tool.name}
              fileCount={pickedFiles.length}
              before={
                pickedFiles[0]
                  ? {
                      bytes: pickedFiles[0].bytes,
                      name: pickedFiles[0].name,
                      mime: pickedFiles[0].mime,
                      format: pickedFiles[0].format,
                    }
                  : null
              }
              result={
                resultFiles.output
                  ? {
                      bytes: resultFiles.output.bytes,
                      name: resultFiles.output.name,
                      mime: resultFiles.output.mime,
                      format: resultFiles.output.format,
                    }
                  : null
              }
              output={
                result?.output &&
                typeof result.output === "object" &&
                !Array.isArray(result.output)
                  ? (result.output as Record<string, unknown>)
                  : null
              }
              inputs={inputs}
              busy={busy}
              onChange={updateMany}
            />
          ) : config.visual ? (
            <PdfVisualTool
              visual={config.visual}
              toolId={tool.id}
              files={pickedFiles}
              inputs={inputs}
              disabled={busy}
              onChange={(patch) => {
                clean();
                setResult(null);
                setResultFiles({});
                setSaveMessage("");
                setInputs((current) => ({ ...current, ...patch }));
              }}
            />
          ) : null}
        </div>
        {exampleCount > 0 && (
          <div className="tool-examples">
            <span className="field-hint">Examples</span>
            <div className="chip-row">
              {config.examples.map((example) => (
                <button
                  key={example.label}
                  type="button"
                  className="chip"
                  onClick={() => loadExample(example.inputs)}
                >
                  {example.label}
                </button>
              ))}
            </div>
          </div>
        )}
        <p className="processing-privacy-note">
          <ShieldCheck size={16} aria-hidden="true" />
          {config.privacy}
        </p>

        {error && (
          <p className="form-error" role="alert" style={{ marginTop: 14 }}>
            {error}
          </p>
        )}

        <div className="tool-run-row" style={{ marginTop: 18 }}>
          <button
            type="submit"
            className="button button-primary button-large"
            disabled={busy || !hydrated}
          >
            {busy ? (
              <>
                <LoaderCircle size={17} className="spin" aria-hidden="true" />
                Processing…
              </>
            ) : (
              <>
                {config.runLabel}
                <ArrowRight size={18} aria-hidden="true" />
              </>
            )}
          </button>
          {busy && (
            <button
              type="button"
              className="button button-secondary"
              onClick={() => abortRef.current?.abort()}
            >
              Cancel
            </button>
          )}
        </div>

        {busy && (
          <div style={{ marginTop: 12 }}>
            <ProcessingProgress
              stage={stage ? stageLabels[stage] : "Working…"}
              progress={progressValue}
              usedWorker={usedWorker}
            />
          </div>
        )}
      </form>

      <section
        className="tool-panel"
        ref={resultPanel}
        tabIndex={-1}
        aria-live="polite"
        aria-labelledby={`${tool.id}-result-heading`}
      >
        <div className="tool-panel-head">
          <div>
            <h2 id={`${tool.id}-result-heading`}>{config.resultTitle}</h2>
            {result?.sample && (
              <p>This is the example. Change a value to see yours.</p>
            )}
          </div>
          <span className="badge badge-accent">
            <ShieldCheck size={14} aria-hidden="true" />
            Runs locally
          </span>
        </div>
        {result && resultExport ? (
          <>
            <ToolResultView
              toolId={tool.id}
              category={tool.category}
              output={result.output}
              inputs={result.inputs}
              files={resultFiles}
              calculator={config.calculator}
            />
            {config.calculator?.finance ? (
              <FinanceInsights
                toolId={tool.id}
                toolName={tool.name}
                sample={result.sample}
                inputs={result.inputs}
                output={asOutputRecord(result.output)}
                outputs={config.calculator.outputs}
                formula={config.calculator.formula}
                assumptions={config.calculator.assumptions}
                currency={
                  config.calculator.currencyField
                    ? String(
                        result.inputs[config.calculator.currencyField] ?? "USD",
                      )
                    : "USD"
                }
                onLoadInputs={loadExample}
              />
            ) : null}
            <div className="result-actions">
              <CopyButton
                text={resultExport.copyText}
                label="Copy result"
                className="button button-secondary button-small"
              />
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={downloadResult}
              >
                <Download size={16} aria-hidden="true" />
                Download
              </button>
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={() => void saveResult()}
              >
                <Bookmark size={16} aria-hidden="true" />
                Save result
              </button>
            </div>
            {saveMessage && (
              <p
                role="status"
                className={cx(
                  "status-line",
                  saveMessage.includes("Saved")
                    ? "text-success"
                    : "field-error",
                )}
                style={{ marginTop: 10 }}
              >
                {saveMessage}
              </p>
            )}
            {transferTargets.length > 0 && (
              <details
                className="processing-transfer-menu"
                style={{ marginTop: 12 }}
              >
                <summary>Open result in another compatible tool</summary>
                <p className="muted small" style={{ marginTop: 4 }}>
                  Sends this result through a local temporary transfer. Nothing
                  is uploaded; the next tool asks you to apply it before
                  running.
                </p>
                <div className="processing-transfer-grid">
                  {transferTargets.map((target) => (
                    <button
                      key={target.toolId}
                      type="button"
                      className="processing-transfer-target"
                      onClick={() => openTransferTarget(target)}
                    >
                      <strong>{target.name}</strong>
                      <span>{target.label}</span>
                    </button>
                  ))}
                </div>
              </details>
            )}
            <div className="result-meta">
              <span>
                Completed in{" "}
                {result.durationMs < 1
                  ? "< 1 ms"
                  : `${Math.round(result.durationMs)} ms`}
              </span>
              <span>
                {usedWorker
                  ? "Processed in a local Web Worker"
                  : "Processed in your browser"}
              </span>
              <span>{tool.version}</span>
            </div>
          </>
        ) : (
          <div className="result-empty">
            <span className="result-empty-icon" aria-hidden="true">
              {busy ? (
                <LoaderCircle className="spin" />
              ) : error ? (
                <CircleAlert />
              ) : (
                <ToolIcon size={28} />
              )}
            </span>
            <strong>
              {busy
                ? "Processing…"
                : error
                  ? "Check your input"
                  : "Your result will appear here"}
            </strong>
            <span>
              {busy
                ? stage
                  ? stageLabels[stage]
                  : "Working locally"
                : error
                  ? "Your input is still here. Correct the error and try again."
                  : hasExample
                    ? `Use the example or edit the input, then select “${config.runLabel}”.`
                    : `Select “${config.runLabel}” to see the result.`}
            </span>
          </div>
        )}
        {statusMessage && !result && (
          <p className="status-line" role="status" style={{ marginTop: 12 }}>
            {statusMessage}
          </p>
        )}
      </section>
      {batchEligible && (
        <BatchProcessingPanel tool={tool} baseInputs={inputs} disabled={busy} />
      )}
    </div>
  );
}
