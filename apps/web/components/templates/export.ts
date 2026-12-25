import { lines, type Project } from "@utilora/text-engine/templates";
import { sniffFormat } from "@utilora/file-core";

export async function picture(file: File) {
  if (file.size > 4000000) throw Error("Image limit is 4 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!["png", "jpeg"].includes(sniffFormat(bytes)?.format ?? ""))
    throw Error("Select a PNG or JPEG.");
  const { inspectImage } = await import("@utilora/image-engine");
  const { width, height } = inspectImage(bytes);
  if (
    width * height > 16000000 ||
    Math.max(width, height) > 12000 ||
    Math.min(width, height) < 1
  )
    throw Error("Image exceeds limits.");
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas"),
      factor = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * factor));
    canvas.height = Math.max(1, Math.round(bitmap.height * factor));
    canvas
      .getContext("2d")!
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL();
  } finally {
    bitmap.close();
  }
}
async function pdf(doc: Project) {
  const { loadPdfLib } = await import("@utilora/pdf-engine");
  const lib = await loadPdfLib();
  const {
    PDFDocument,
    StandardFonts: f,
    rgb,
    pushGraphicsState,
    popGraphicsState,
    translate,
    rotateRadians,
  } = lib;
  const file = await PDFDocument.create();
  const color = (v: string) =>
    rgb(
      ...([1, 3, 5].map((n) => parseInt(v.slice(n, n + 2), 16) / 255) as [
        number,
        number,
        number,
      ]),
    );
  const faces = new Map<string, Awaited<ReturnType<typeof file.embedFont>>>();
  for (const page of doc.pages) {
    const p = file.addPage([doc.width, doc.height]);
    if (page.background !== "transparent")
      p.drawRectangle({
        width: doc.width,
        height: doc.height,
        color: color(page.background),
      });
    for (const l of page.layers) {
      p.pushOperators(
        pushGraphicsState(),
        translate(l.x, doc.height - l.y),
        rotateRadians((-l.angle * Math.PI) / 180),
      );
      const paint = color(l.color);
      if (l.kind === "rect")
        p.drawRectangle({
          x: 0,
          y: -l.h,
          width: l.w,
          height: l.h,
          color: paint,
        });
      else if (l.kind === "ellipse")
        p.drawEllipse({
          x: l.w / 2,
          y: -l.h / 2,
          xScale: l.w / 2,
          yScale: l.h / 2,
          color: paint,
        });
      else if (l.kind === "image") {
        const img = await file.embedPng(l.value);
        const { width, height } = img.scaleToFit(l.w, l.h);
        p.drawImage(img, {
          x: (l.w - width) / 2,
          y: -(l.h + height) / 2,
          width,
          height,
        });
      } else {
        const name =
          l.font === "Arial"
            ? l.bold
              ? f.HelveticaBold
              : f.Helvetica
            : l.font === "Georgia"
              ? l.bold
                ? f.TimesRomanBold
                : f.TimesRoman
              : l.bold
                ? f.CourierBold
                : f.Courier;
        if (!faces.has(name)) faces.set(name, await file.embedFont(name));
        const font = faces.get(name)!;
        lines(l).forEach((line, j) =>
          p.drawText(line, {
            font,
            size: l.size,
            x: 0,
            y: -l.size * (1 + 1.3 * j),
            color: paint,
          }),
        );
      }
      p.pushOperators(popGraphicsState());
    }
  }
  return new Blob([new Uint8Array(await file.save())], {
    type: "application/pdf",
  });
}
export async function download(
  doc: Project,
  svg: SVGSVGElement,
  format: string,
  scale: number,
) {
  let blob: Blob;
  if (format === "json")
    blob = new Blob([JSON.stringify(doc)], { type: "application/json" });
  else if (format === "pdf") blob = await pdf(doc);
  else {
    const copy = svg.cloneNode(true) as SVGSVGElement;
    copy.removeAttribute("style");
    blob = new Blob([new XMLSerializer().serializeToString(copy)], {
      type: "image/svg+xml",
    });
    if (format !== "svg") {
      if (doc.width * doc.height * scale ** 2 > 16000000)
        throw Error("Reduce scale to stay within 16 MP.");
      const url = URL.createObjectURL(blob);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = doc.width * scale;
        c.height = doc.height * scale;
        const ctx = c.getContext("2d")!;
        if (format === "jpeg") {
          ctx.fillStyle = "white";
          ctx.fillRect(0, 0, c.width, c.height);
        }
        ctx.drawImage(img, 0, 0, c.width, c.height);
        blob = await new Promise<Blob>((resolve, reject) =>
          c.toBlob((b) => (b ? resolve(b) : reject()), "image/" + format, 0.96),
        );
      } finally {
        URL.revokeObjectURL(url);
      }
    }
  }
  const link = document.createElement("a");
  link.download = doc.id + "." + format;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
