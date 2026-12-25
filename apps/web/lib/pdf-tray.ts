"use client";

import type { FileValidationPolicy } from "@utilora/file-core";
import {
  findCompatibleTools,
  type TransferFile,
  type TransferPayload,
} from "@utilora/tool-transfer";
import type { PickedFile } from "@/components/processing/file-selection";
import { getToolFilePolicy } from "@/lib/processing-policies";
import { createLocalTransfer } from "@/lib/transfer-client";

/**
 * Files dropped on the PDF page. They live in this tab's memory only, so they
 * survive a trip into a tool and back, and vanish on reload or after 30 idle
 * minutes.
 */
export type PdfTray = { files: PickedFile[]; activeId: string | null };

const EMPTY: PdfTray = { files: [], activeId: null };
const TTL_MS = 30 * 60 * 1000;

let tray: PdfTray = EMPTY;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function commit(next: PdfTray) {
  tray = next;
  clearTimeout(timer);
  if (next.files.length) timer = setTimeout(() => commit(EMPTY), TTL_MS);
  for (const listener of listeners) listener();
}

export const pdfTray = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  get: () => tray,
  getServer: () => EMPTY,
  setFiles(files: PickedFile[], activeId = tray.activeId) {
    const active = files.some((file) => file.id === activeId)
      ? activeId
      : (files[0]?.id ?? null);
    commit(files.length ? { files, activeId: active } : EMPTY);
  },
  activate(id: string) {
    commit({ ...tray, activeId: id });
  },
  remove(id: string) {
    pdfTray.setFiles(tray.files.filter((file) => file.id !== id));
  },
  clear() {
    commit(EMPTY);
  },
};

/** Encrypted and damaged PDFs are welcome: Unlock and Repair need them. */
export const TRAY_POLICY: FileValidationPolicy = {
  id: "pdf-tray",
  label: "PDF or image",
  allowedFormats: ["pdf", "jpeg", "png", "webp", "tiff", "svg"],
  allowedCategories: ["pdf", "image", "text"],
  maxBytes: 16 * 1024 * 1024,
  maxFiles: 20,
  rejectMismatch: true,
  checks: { svgSafety: true },
};
export const TRAY_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.tif,.tiff,.svg";

/** These read every file in the tray; all others work on the active one. */
const MULTI_FILE_TOOLS = new Set([
  "pdf_merge",
  "pdf_insert_pages",
  "pdf_compare",
  "pdf_images_to_pdf",
]);

function toTransfer(file: PickedFile): TransferFile {
  return {
    name: file.name,
    mime: file.mime,
    format: file.format,
    bytes: file.bytes,
    size: file.size,
  };
}

function payloadFor(toolId: string, state: PdfTray): TransferPayload | null {
  const active = state.files.find((file) => file.id === state.activeId);
  if (!active) return null;
  if (!MULTI_FILE_TOOLS.has(toolId))
    return { kind: "file", file: toTransfer(active), label: active.name };
  const policy = getToolFilePolicy(toolId);
  const usable = state.files.filter((file) =>
    policy.allowedFormats?.includes(file.format),
  );
  const max = policy.maxFiles ?? 20;
  // Past the tool's limit, the file on top must not be the one left behind.
  const ordered =
    usable.length > max
      ? [active, ...usable.filter((file) => file !== active)]
      : usable;
  return { kind: "files", files: ordered.slice(0, max).map(toTransfer) };
}

/** PDF tools that accept what is in the tray right now. */
export function pdfToolsFor(state: PdfTray): Set<string> {
  const ids = new Set<string>();
  for (const probe of ["pdf_inspector", "pdf_merge", "pdf_images_to_pdf"]) {
    const payload = payloadFor(probe, state);
    if (!payload || (payload.kind === "files" && !payload.files.length))
      continue;
    const now = Date.now();
    for (const tool of findCompatibleTools({
      id: "probe",
      ownerId: "probe",
      sourceToolId: null,
      createdAt: now,
      expiresAt: now,
      payload,
    }))
      if (
        tool.toolId.startsWith("pdf_") &&
        MULTI_FILE_TOOLS.has(tool.toolId) === (payload.kind === "files")
      )
        ids.add(tool.toolId);
  }
  return ids;
}

/**
 * Hands the tray to a tool and returns the address to open. The transfer has
 * no source tool: the visitor picked both the file and the job, so the tool
 * page loads it without asking again.
 */
export function handOff(toolId: string, slug: string): string {
  const payload = payloadFor(toolId, tray);
  if (!payload) return `/pdf/${slug}`;
  const record = createLocalTransfer(payload, null);
  return `/pdf/${slug}?transfer=${encodeURIComponent(record.id)}`;
}
