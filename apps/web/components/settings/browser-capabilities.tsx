"use client";

import { useEffect, useState } from "react";
import {
  detectCapabilities,
  type DeviceCapabilities,
} from "@utilora/processing-router";
import { Badge } from "@/components/ui/primitives";

export function BrowserCapabilitiesSetting() {
  const [caps, setCaps] = useState<DeviceCapabilities | null>(null);
  useEffect(() => {
    setCaps(detectCapabilities());
  }, []);
  if (!caps) {
    return (
      <div className="muted small" role="status">
        Checking local browser capabilities…
      </div>
    );
  }
  const rows: { label: string; available: boolean; note?: string }[] = [
    {
      label: "Web Workers",
      available: caps.workers,
      note: "Off-main-thread tool execution",
    },
    { label: "WebAssembly", available: caps.wasm, note: "Lazy WASM engines" },
    {
      label: "OffscreenCanvas",
      available: caps.offscreenCanvas,
      note: "Worker image processing",
    },
    {
      label: "WebCodecs",
      available: caps.webCodecs,
      note: "Native codec APIs where supported",
    },
    {
      label: "SharedArrayBuffer threads",
      available: caps.sharedArrayBuffer && caps.crossOriginIsolated,
      note:
        caps.sharedArrayBuffer && !caps.crossOriginIsolated
          ? "Buffer exists but page is not cross-origin isolated; single-thread fallback is used"
          : "Requires cross-origin isolation; optional",
    },
    {
      label: "IndexedDB",
      available: caps.indexedDB,
      note: "Local workspace and temporary metadata",
    },
    {
      label: "Origin Private File System",
      available: caps.opfs,
      note: "Used for temporary files when available",
    },
    {
      label: "File System Access API",
      available: caps.fileSystemAccess,
      note: "Folder selection where supported",
    },
    {
      label: "Clipboard API",
      available: caps.clipboard,
      note: "Copy and paste helpers",
    },
    {
      label: "Streams",
      available: caps.streams,
      note: "Chunked export/import where supported",
    },
    {
      label: "Compression Streams",
      available: caps.compressionStreams,
      note: "Optional native compression",
    },
    {
      label: "createImageBitmap",
      available: caps.createImageBitmap,
      note: "Browser image decoding",
    },
  ];
  return (
    <div
      className="data-usage-list"
      aria-label="Detected browser processing capabilities"
    >
      {rows.map((row) => (
        <div className="data-usage-row" key={row.label}>
          <div>
            <span>{row.label}</span>
            {row.note && <div className="muted small">{row.note}</div>}
          </div>
          <Badge tone={row.available ? "success" : "neutral"}>
            {row.available ? "Supported" : "Unavailable"}
          </Badge>
        </div>
      ))}
      <p className="muted small">
        Capability detection uses feature checks only. It does not collect or
        persist browser fingerprints. Unsupported operations show clear
        fallbacks or local-only boundaries.
      </p>
    </div>
  );
}
