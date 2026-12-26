export function formatNumber(value: number, maximumFractionDigits = 6) {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits,
    useGrouping: true,
  }).format(value);
}

export function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function splitDiffLines(text: string) {
  const segments = text.split("\n");
  if (segments.length > 1 && segments[segments.length - 1] === "")
    segments.pop();
  return segments;
}

function hexPreview(bytes: number[]) {
  const lines: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 16) {
    const row = bytes.slice(offset, offset + 16);
    const hex = row.map((byte) => byte.toString(16).padStart(2, "0")).join(" ");
    const ascii = row
      .map((byte) =>
        byte >= 32 && byte <= 126 ? String.fromCharCode(byte) : ".",
      )
      .join("");
    lines.push(
      `${offset.toString(16).padStart(4, "0")}  ${hex.padEnd(47, " ")}  ${ascii}`,
    );
  }
  return lines.join("\n");
}

export type ResultExport = {
  copyText: string;
  downloadContent: string;
  mime: string;
  extension: string;
  filename: string;
};

export function getResultExport(
  toolId: string,
  toolSlug: string,
  output: unknown,
  inputs: Record<string, unknown>,
): ResultExport {
  const data = asRecord(output);
  const baseName = `zappykit-${toolSlug}-result`;
  const json = JSON.stringify(data, null, 2);
  if (toolId === "percentage_calculator") {
    const value = Number(data.value);
    const suffix = inputs.mode === "of" ? "" : "%";
    const text = `${formatNumber(value)}${suffix}`;
    return {
      copyText: text,
      downloadContent: `${text}\n`,
      mime: "text/plain",
      extension: "txt",
      filename: `${baseName}.txt`,
    };
  }
  if (toolId === "unit_converter") {
    const value = Number(data.value);
    const text = `${formatNumber(value)} ${String(inputs.to ?? "")}`;
    return {
      copyText: text,
      downloadContent: `${text}\n`,
      mime: "text/plain",
      extension: "txt",
      filename: `${baseName}.txt`,
    };
  }
  if (toolId === "json_formatter") {
    const result = String(data.result ?? "");
    return {
      copyText: result,
      downloadContent: result,
      mime: "application/json",
      extension: "json",
      filename: `${baseName}.json`,
    };
  }
  if (toolId === "qr_generator") {
    const svg = String(data.svg ?? "");
    return {
      copyText: svg,
      downloadContent: svg,
      mime: "image/svg+xml",
      extension: "svg",
      filename: "zappykit-qr.svg",
    };
  }
  if (toolId === "sha256_checksum") {
    const result = String(data.result ?? "");
    return {
      copyText: result,
      downloadContent: `${result}\n`,
      mime: "text/plain",
      extension: "txt",
      filename: "zappykit-sha256.txt",
    };
  }
  if (toolId === "uuid_generator") {
    const values = Array.isArray(data.values) ? data.values.map(String) : [];
    const text = values.join("\n");
    return {
      copyText: text,
      downloadContent: `${text}\n`,
      mime: "text/plain",
      extension: "txt",
      filename: "zappykit-uuids.txt",
    };
  }
  if (toolId === "base64_converter") {
    if (inputs.mode === "decode-bytes") {
      const bytes = Array.isArray(data.bytes) ? data.bytes.map(Number) : [];
      const hex = hexPreview(bytes);
      return {
        copyText: hex || json,
        downloadContent: `${hex}\n`,
        mime: "text/plain",
        extension: "txt",
        filename: `${baseName}.txt`,
      };
    }
    const text = String(data.result ?? "");
    return {
      copyText: text,
      downloadContent: text,
      mime: "text/plain",
      extension: "txt",
      filename: `${baseName}.txt`,
    };
  }
  if (toolId === "url_converter") {
    const text = String(data.result ?? "");
    return {
      copyText: text,
      downloadContent: text,
      mime: "text/plain",
      extension: "txt",
      filename: `${baseName}.txt`,
    };
  }
  if (toolId === "text_diff") {
    const changes = Array.isArray(data.changes) ? data.changes : [];
    const lines = changes.flatMap((change) => {
      const item = asRecord(change);
      const kind = String(item.kind ?? "unchanged");
      const prefix = kind === "added" ? "+" : kind === "removed" ? "-" : " ";
      return splitDiffLines(String(item.text ?? "")).map(
        (line) => `${prefix} ${line}`,
      );
    });
    const text = lines.join("\n");
    return {
      copyText: text,
      downloadContent: `${text}\n`,
      mime: "text/plain",
      extension: "txt",
      filename: `${baseName}.txt`,
    };
  }
  if (toolId === "csv_to_json") {
    const text = String(data.json ?? "");
    return {
      copyText: text,
      downloadContent: text,
      mime: "application/json",
      extension: "json",
      filename: "converted-records.json",
    };
  }
  if (toolId === "json_to_csv") {
    const text = String(data.csv ?? "");
    return {
      copyText: text,
      downloadContent: text,
      mime: "text/csv",
      extension: "csv",
      filename: "converted-records.csv",
    };
  }
  if (toolId === "text_encoding_converter") {
    const text = String(data.text ?? "");
    return {
      copyText: text,
      downloadContent: text,
      mime: "text/plain",
      extension: "txt",
      filename: "converted-text.txt",
    };
  }
  if (toolId === "image_inspector") {
    return {
      copyText: json,
      downloadContent: `${json}\n`,
      mime: "application/json",
      extension: "json",
      filename: "image-metadata-report.json",
    };
  }
  if (toolId === "image_palette") {
    const text = String(data.json ?? json);
    return {
      copyText: String(data.css ?? text),
      downloadContent: `${text}\n`,
      mime: "application/json",
      extension: "json",
      filename: "image-color-palette.json",
    };
  }
  if (toolId === "image_ocr") {
    const text = String(data.text ?? "");
    return {
      copyText: text,
      downloadContent: `${text}\n`,
      mime: "text/plain",
      extension: "txt",
      filename: "image-ocr-text.txt",
    };
  }
  if (toolId === "image_to_base64") {
    const text = String(data.dataUrl ?? data.base64 ?? "");
    return {
      copyText: text,
      downloadContent: text,
      mime: "text/plain",
      extension: "txt",
      filename: "image-base64.txt",
    };
  }
  if (toolId === "pdf_to_text" || toolId === "pdf_ocr") {
    const text = String(data.text ?? "");
    return {
      copyText: text,
      downloadContent: `${text}\n`,
      mime: "text/plain",
      extension: "txt",
      filename: toolId === "pdf_ocr" ? "ocr-text.txt" : "extracted-text.txt",
    };
  }
  return {
    copyText: json,
    downloadContent: `${json}\n`,
    mime: "application/json",
    extension: "json",
    filename: `${baseName}.json`,
  };
}
