import { StyleSheet, Text, View } from "react-native";
import type { AppColors } from "../theme";

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

export function formatNumber(value: number, maximumFractionDigits = 6) {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits,
    useGrouping: true,
  }).format(value);
}

export function formatBytes(value: number) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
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

export function resultToText(
  toolId: string,
  output: unknown,
  payload: Record<string, unknown>,
) {
  const data = asRecord(output);
  switch (toolId) {
    case "percentage_calculator": {
      const value = Number(data.value);
      return payload.mode === "of"
        ? formatNumber(value)
        : `${value > 0 && payload.mode === "change" ? "+" : ""}${formatNumber(value)}%`;
    }
    case "unit_converter":
      return `${formatNumber(Number(data.value))} ${String(payload.to ?? "")}`;
    case "word_counter":
      return [
        `Words: ${Number(data.words)}`,
        `Characters: ${Number(data.characters)}`,
        `Non-whitespace characters: ${Number(data.nonWhitespace)}`,
        `Paragraphs: ${Number(data.paragraphs)}`,
        `Reading time (min): ${Number(data.readingMinutes).toFixed(2)}`,
      ].join("\n");
    case "json_formatter":
      return String(data.result ?? "");
    case "qr_generator":
      return String(data.svg ?? "");
    case "sha256_checksum":
    case "url_converter":
      return String(data.result ?? "");
    case "uuid_generator":
      return Array.isArray(data.values)
        ? data.values.map(String).join("\n")
        : "";
    case "base64_converter": {
      if (payload.mode === "decode-bytes") {
        const bytes = Array.isArray(data.bytes) ? data.bytes.map(Number) : [];
        return hexPreview(bytes);
      }
      return String(data.result ?? "");
    }
    case "text_diff": {
      const changes = Array.isArray(data.changes) ? data.changes : [];
      return changes
        .flatMap((change) => {
          const item = asRecord(change);
          const kind = String(item.kind ?? "unchanged");
          const prefix =
            kind === "added" ? "+" : kind === "removed" ? "-" : " ";
          return splitDiffLines(String(item.text ?? "")).map(
            (line) => `${prefix} ${line}`,
          );
        })
        .join("\n");
    }
    default:
      return JSON.stringify(data, null, 2);
  }
}

function Metric({
  label,
  value,
  note,
  colors,
}: {
  label: string;
  value: string;
  note?: string;
  colors: AppColors;
}) {
  return (
    <View
      style={{
        width: "47%",
        flexGrow: 1,
        padding: 12,
        borderRadius: 13,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.background,
        gap: 2,
      }}
    >
      <Text style={{ color: colors.muted, fontSize: 10.5 }}>{label}</Text>
      <Text
        style={{
          color: colors.text,
          fontSize: 19,
          fontWeight: "700",
          letterSpacing: -0.5,
        }}
      >
        {value}
      </Text>
      {note ? (
        <Text style={{ color: colors.muted, fontSize: 10.5 }}>{note}</Text>
      ) : null}
    </View>
  );
}

export function NativeResult({
  toolId,
  output,
  payload,
  colors,
}: {
  toolId: string;
  output: unknown;
  payload: Record<string, unknown>;
  colors: AppColors;
}) {
  const data = asRecord(output);

  if (toolId === "percentage_calculator") {
    const value = Number(data.value);
    const mode = String(payload.mode ?? "of");
    const a = Number(payload.a);
    const b = Number(payload.b);
    const label =
      mode === "of"
        ? `${formatNumber(a)}% of ${formatNumber(b)}`
        : mode === "change"
          ? `Change from ${formatNumber(a)} to ${formatNumber(b)}`
          : `Difference between ${formatNumber(a)} and ${formatNumber(b)}`;
    const display =
      mode === "of"
        ? formatNumber(value)
        : `${value > 0 && mode === "change" ? "+" : ""}${formatNumber(value)}%`;
    return (
      <View
        style={[
          styles.hero,
          { backgroundColor: colors.background, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.heroLabel, { color: colors.muted }]}>{label}</Text>
        <Text selectable style={[styles.heroValue, { color: colors.text }]}>
          {display}
        </Text>
      </View>
    );
  }

  if (toolId === "unit_converter") {
    const from = String(payload.from ?? "");
    const to = String(payload.to ?? "");
    return (
      <View
        style={[
          styles.hero,
          { backgroundColor: colors.background, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.heroLabel, { color: colors.muted }]}>
          {formatNumber(Number(payload.value))} {from} converted to {to}
        </Text>
        <Text selectable style={[styles.heroValue, { color: colors.text }]}>
          {formatNumber(Number(data.value))} {to}
        </Text>
      </View>
    );
  }

  if (toolId === "qr_generator") {
    const matrix = Array.isArray(data.matrix) ? data.matrix.map(String) : [];
    const size = Math.min(Number(data.size) || 256, 256);
    const cell = matrix.length ? size / matrix.length : 0;
    return (
      <View style={{ gap: 10 }}>
        <View
          accessibilityLabel="Generated QR code"
          style={{
            alignSelf: "center",
            width: size + 24,
            padding: 12,
            borderRadius: 16,
            backgroundColor: "#ffffff",
          }}
        >
          {matrix.map((row, rowIndex) => (
            <View key={rowIndex} style={{ flexDirection: "row", height: cell }}>
              {(row.match(/0+|1+/g) ?? []).map((run, runIndex) => (
                <View
                  key={runIndex}
                  style={{
                    flex: run.length,
                    backgroundColor: run[0] === "1" ? "#000" : "#fff",
                  }}
                />
              ))}
            </View>
          ))}
        </View>
        <View style={styles.metrics}>
          <Metric
            label="Size"
            value={`${Number(data.size)} × ${Number(data.size)}`}
            colors={colors}
          />
          <Metric
            label="Format"
            value="SVG"
            note="Share or select the text output"
            colors={colors}
          />
        </View>
      </View>
    );
  }

  if (toolId === "word_counter") {
    const words = Number(data.words);
    const minutes = Number(data.readingMinutes);
    return (
      <View style={styles.metrics}>
        <Metric label="Words" value={formatNumber(words)} colors={colors} />
        <Metric
          label="Characters"
          value={formatNumber(Number(data.characters))}
          colors={colors}
        />
        <Metric
          label="Non-whitespace"
          value={formatNumber(Number(data.nonWhitespace))}
          colors={colors}
        />
        <Metric
          label="Paragraphs"
          value={formatNumber(Number(data.paragraphs))}
          colors={colors}
        />
        <Metric
          label="Reading time"
          value={
            words === 0
              ? "0 min"
              : minutes < 1
                ? "< 1 min"
                : `${Math.ceil(minutes)} min`
          }
          note="At 200 words / minute"
          colors={colors}
        />
      </View>
    );
  }

  if (toolId === "image_inspector") {
    const mime = String(data.mime ?? "");
    return (
      <View style={styles.metrics}>
        <Metric
          label="Width"
          value={`${formatNumber(Number(data.width))} px`}
          colors={colors}
        />
        <Metric
          label="Height"
          value={`${formatNumber(Number(data.height))} px`}
          colors={colors}
        />
        <Metric
          label="Type"
          value={mime.replace("image/", "").toUpperCase()}
          note={mime}
          colors={colors}
        />
        <Metric
          label="File size"
          value={formatBytes(Number(data.size))}
          colors={colors}
        />
        <Metric
          label="Aspect ratio"
          value={formatNumber(Number(data.aspectRatio), 3)}
          note="width ÷ height"
          colors={colors}
        />
      </View>
    );
  }

  if (toolId === "csv_inspector") {
    const headers = Array.isArray(data.headers) ? data.headers.map(String) : [];
    const missing = Array.isArray(data.missing) ? data.missing.map(Number) : [];
    return (
      <View style={{ gap: 10 }}>
        <View style={styles.metrics}>
          <Metric
            label="Data rows"
            value={formatNumber(Number(data.rows))}
            colors={colors}
          />
          <Metric
            label="Columns"
            value={formatNumber(Number(data.columns))}
            colors={colors}
          />
        </View>
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          {headers.length > 0
            ? `Headers: ${headers.join(" · ")}`
            : "No header row detected"}
        </Text>
        <View style={{ gap: 4 }}>
          {missing.map((count, index) => (
            <View key={index} style={styles.diffRow}>
              <Text style={{ color: colors.text, fontSize: 12.5, flex: 1 }}>
                {headers[index] || `Column ${index + 1}`}
              </Text>
              <Text
                style={{
                  color: count > 0 ? colors.warning : colors.muted,
                  fontSize: 12.5,
                }}
              >
                {count} missing
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  if (toolId === "text_diff") {
    const changes = Array.isArray(data.changes) ? data.changes : [];
    let added = 0;
    let removed = 0;
    const lines: { kind: string; text: string }[] = [];
    for (const change of changes) {
      const item = asRecord(change);
      const kind = String(item.kind ?? "unchanged");
      for (const text of splitDiffLines(String(item.text ?? ""))) {
        if (kind === "added") added += 1;
        if (kind === "removed") removed += 1;
        lines.push({ kind, text });
      }
    }
    return (
      <View style={{ gap: 8 }}>
        <Text style={{ color: colors.muted, fontSize: 12.5 }}>
          +{added} added · −{removed} removed · {lines.length - added - removed}{" "}
          unchanged
        </Text>
        <View
          style={{
            borderRadius: 13,
            borderWidth: 1,
            borderColor: colors.border,
            overflow: "hidden",
          }}
        >
          {lines.map((line, index) => (
            <View
              key={index}
              style={{
                flexDirection: "row",
                gap: 6,
                paddingHorizontal: 10,
                paddingVertical: 5,
                backgroundColor:
                  line.kind === "added"
                    ? "rgba(22,163,74,0.16)"
                    : line.kind === "removed"
                      ? "rgba(220,38,38,0.14)"
                      : colors.background,
              }}
            >
              <Text
                style={{
                  width: 14,
                  fontWeight: "700",
                  color:
                    line.kind === "added"
                      ? colors.success
                      : line.kind === "removed"
                        ? colors.error
                        : colors.muted,
                  fontFamily: "Courier",
                  fontSize: 12,
                }}
              >
                {line.kind === "added"
                  ? "+"
                  : line.kind === "removed"
                    ? "−"
                    : " "}
              </Text>
              <Text
                selectable
                style={{
                  flex: 1,
                  color: line.kind === "unchanged" ? colors.muted : colors.text,
                  fontFamily: "Courier",
                  fontSize: 12,
                  lineHeight: 18,
                }}
              >
                {line.text || " "}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  if (toolId === "uuid_generator") {
    return (
      <Text
        selectable
        style={{
          color: colors.text,
          fontFamily: "Courier",
          fontSize: 12.5,
          lineHeight: 20,
        }}
      >
        {resultToText(toolId, output, payload)}
      </Text>
    );
  }

  if (toolId === "sha256_checksum") {
    return (
      <View style={{ gap: 6 }}>
        <Text
          selectable
          style={{
            color: colors.text,
            fontFamily: "Courier",
            fontSize: 12.5,
            lineHeight: 20,
          }}
        >
          {String(data.result ?? "")}
        </Text>
        <Text style={{ color: colors.muted, fontSize: 11.5 }}>
          64 hexadecimal characters · SHA-256
        </Text>
      </View>
    );
  }

  if (toolId === "base64_converter" && payload.mode === "decode-bytes") {
    const bytes = Array.isArray(data.bytes) ? data.bytes.map(Number) : [];
    return (
      <View style={{ gap: 8 }}>
        <Text style={{ color: colors.muted, fontSize: 12.5 }}>
          Decoded {bytes.length} bytes
        </Text>
        <Text
          selectable
          style={{
            color: colors.text,
            fontFamily: "Courier",
            fontSize: 12,
            lineHeight: 18,
            padding: 10,
            borderRadius: 12,
            backgroundColor: colors.background,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          {bytes.length ? hexPreview(bytes) : "No bytes decoded."}
        </Text>
      </View>
    );
  }

  const text =
    toolId === "json_formatter" ||
    toolId === "base64_converter" ||
    toolId === "url_converter"
      ? String(data.result ?? "")
      : JSON.stringify(data, null, 2);
  return (
    <Text
      selectable
      style={{
        color: colors.text,
        fontFamily: "Courier",
        fontSize: 12.5,
        lineHeight: 19,
      }}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  hero: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 4,
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  heroValue: {
    fontSize: 36,
    fontWeight: "700",
    letterSpacing: -1.3,
    lineHeight: 40,
  },
  metrics: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  diffRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
});
