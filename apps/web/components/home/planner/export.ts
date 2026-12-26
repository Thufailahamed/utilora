"use client";

import { planSvg, type Plan } from "@utilora/tool-registry/home/plan";
import { saveFile } from "@/lib/home-browser";

const fileName = (plan: Plan) =>
  plan.name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "plan";

/** Draws one floor to a PNG. `long` is the longer side in pixels. */
export async function planPng(plan: Plan, index: number, long = 3200) {
  const svg = planSvg(plan, index);
  const [, w, h] = svg.match(/width="([\d.]+)mm" height="([\d.]+)mm"/)!;
  const ratio = Number(w) / Number(h);
  const width = Math.round(ratio >= 1 ? long : long * ratio);
  const height = Math.round(ratio >= 1 ? long / ratio : long);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    svg
      .replace(/width="[\d.]+mm"/, `width="${width}"`)
      .replace(/height="[\d.]+mm"/, `height="${height}"`),
  )}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(image, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((done) =>
    canvas.toBlob(done, "image/png"),
  );
  if (!blob) throw Error("This browser could not create the picture.");
  return blob;
}

export async function exportPlan(
  plan: Plan,
  index: number,
  format: "png" | "svg" | "pdf" | "json",
) {
  const name = fileName(plan);
  if (format === "json")
    return saveFile(
      new Blob([JSON.stringify(plan, null, 2)], { type: "application/json" }),
      `${name}.zappykit-plan.json`,
    );
  const floor = plan.floors.length > 1 ? `-${index + 1}` : "";
  if (format === "svg")
    return saveFile(
      new Blob([planSvg(plan, index)], { type: "image/svg+xml" }),
      `${name}${floor}.svg`,
    );
  if (format === "png")
    return saveFile(await planPng(plan, index), `${name}${floor}.png`);
  const { imagesToPdf } = await import("@utilora/pdf-engine");
  const pages = await Promise.all(
    plan.floors.map(async (_, i) => ({
      name: `floor-${i + 1}.png`,
      mime: "image/png",
      bytes: new Uint8Array(await (await planPng(plan, i)).arrayBuffer()),
    })),
  );
  const { bytes } = await imagesToPdf(pages, {
    pageSize: "a4",
    orientation: "auto",
    title: plan.name,
  } as Parameters<typeof imagesToPdf>[1]);
  saveFile(
    new Blob([bytes as BlobPart], { type: "application/pdf" }),
    `${name}.pdf`,
  );
}
