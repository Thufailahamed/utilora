"use client";

import { useEffect, useState } from "react";
import { FileImage } from "lucide-react";
import type { PickedFile } from "@/components/processing/file-selection";
import type { Values } from "@/lib/pdf-fields";
import { PAPER } from "@/lib/pdf-paper";

export function useObjectUrl(file: { bytes: Uint8Array; mime: string } | null) {
  const [url, setUrl] = useState("");
  const bytes = file?.bytes;
  const mime = file?.mime;
  useEffect(() => {
    if (!bytes) return setUrl("");
    const next = URL.createObjectURL(
      new Blob([bytes as unknown as BlobPart], { type: mime }),
    );
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [bytes, mime]);
  return url;
}

function Picture({
  file,
  values,
  onWide,
}: {
  file: PickedFile;
  values: Values;
  onWide: (wide: boolean) => void;
}) {
  const url = useObjectUrl(file);
  const [failed, setFailed] = useState(false);
  const align = String(values.align);
  const position = `${align.includes("left") ? "0%" : align.includes("right") ? "100%" : "50%"} ${align.includes("top") ? "0%" : align.includes("bottom") ? "100%" : "50%"}`;
  if (failed || file.format === "tiff")
    return (
      <span className="pt-no-preview">
        <FileImage aria-hidden="true" />
        {file.name}
      </span>
    );
  return url ? (
    <img
      src={url}
      alt={file.name}
      onError={() => setFailed(true)}
      onLoad={(event) =>
        onWide(
          event.currentTarget.naturalWidth > event.currentTarget.naturalHeight,
        )
      }
      style={{
        objectFit:
          values.fit === "stretch"
            ? "fill"
            : values.fit === "cover"
              ? "cover"
              : "contain",
        objectPosition: position,
      }}
    />
  ) : null;
}

function Paper({ files, values }: { files: PickedFile[]; values: Values }) {
  const [wide, setWide] = useState(false);
  const custom = values.pageSize === "custom";
  const [a, b] = custom
    ? [Number(values.width) || 595, Number(values.height) || 842]
    : (PAPER[String(values.pageSize)] ?? PAPER.a4!);
  const landscape =
    values.orientation === "landscape" ||
    (values.orientation === "auto" && wide);
  const width = landscape ? Math.max(a, b) : Math.min(a, b);
  const height = landscape ? Math.min(a, b) : Math.max(a, b);
  const per = Number(values.imagesPerPage);
  const margin = (Number(values.margin) / width) * 100;
  const gap = (10 / width) * 100;
  const grid =
    per === 1
      ? "1fr / 1fr"
      : per === 4
        ? "1fr 1fr / 1fr 1fr"
        : landscape
          ? "1fr / 1fr 1fr"
          : "1fr 1fr / 1fr";
  return (
    <span
      className="pt-page is-paper"
      data-wide={landscape ? "" : undefined}
      style={{
        aspectRatio: `${width} / ${height}`,
        background: String(values.background),
      }}
    >
      <span
        style={{
          inset: `${(margin * width) / height}% ${margin}%`,
          gap: `${gap}cqw`,
          gridTemplate: grid,
        }}
      >
        {files.map((file, index) => (
          <Picture
            key={file.id}
            file={file}
            values={values}
            onWide={(next) => index === 0 && setWide(next)}
          />
        ))}
      </span>
    </span>
  );
}

/** Pages as the images will land on them. */
export function ImagePages({
  files,
  values,
}: {
  files: PickedFile[];
  values: Values;
}) {
  const per = Number(values.imagesPerPage) || 1;
  const sheets = Array.from(
    { length: Math.ceil(files.length / per) },
    (_, index) => files.slice(index * per, (index + 1) * per),
  );
  return (
    <>
      <div className="pt-bar">
        <div>
          <span>
            {sheets.length} {sheets.length === 1 ? "page" : "pages"}
          </span>
        </div>
      </div>
      <div
        className="pt-scroll"
        tabIndex={0}
        role="region"
        aria-label="New PDF"
      >
        <ol
          className="pt-grid"
          aria-label="Pages of the new PDF"
          style={
            {
              "--thumb": sheets.length === 1 ? "420px" : "210px",
            } as React.CSSProperties
          }
        >
          {sheets.map((sheet, index) => (
            <li key={sheet[0]!.id}>
              <div className="pt-card">
                <Paper files={sheet} values={values} />
              </div>
              <div className="pt-under">
                <b>{index + 1}</b>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
