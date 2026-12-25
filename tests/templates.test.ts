import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import {
  communityLinks,
  communityPreview,
  communityTemplates,
} from "../packages/tool-registry/community-templates.ts";
import forms from "../packages/tool-registry/official-forms.json";
import { it, expect } from "vitest";
import {
  designs,
  originalTemplateDesigns,
  project,
} from "../packages/tool-registry/templates.ts";
import {
  parseProject,
  issue,
  lines,
} from "../packages/text-engine/templates.ts";
it("keeps unique layouts and safe, editable project round trips", () => {
  expect(designs).toHaveLength(90);
  expect(designs.filter((d) => d.license === "Utilora original")).toEqual([]);
  const live = new Set(designs.map((d) => d.id));
  expect(originalTemplateDesigns.filter((d) => live.has(d.id))).toEqual([]);
  expect(new Set(designs.map((d) => d.id)).size).toBe(designs.length);
  expect(
    new Set(
      designs.map((d) =>
        JSON.stringify(
          d.pages.map((p) => p.layers.map((l) => [l.x, l.y, l.kind])),
        ),
      ),
    ).size,
  ).toBe(designs.length);
  for (const d of designs) {
    const p = project(d);
    expect(parseProject(JSON.stringify(p), d.id)).toEqual(p);
    expect(issue(p)).toBe("");
    for (const page of p.pages)
      expect(page.layers.some((l) => l.kind === "text")).toBeTruthy();
  }
});
it("rejects external images, unsafe styles, extra keys and oversized projects", () => {
  const p = project(designs[0]!);
  for (const patch of [
    { kind: "image", value: "https://example.com" },
    { color: "url(#id)" },
    { value: "a".repeat(1501) },
    { onclick: "bad" },
    { kind: "image", value: "data:image/svg+xml,<svg/>" },
    { x: -1 },
  ]) {
    const bad = structuredClone(p);
    Object.assign(bad.pages[0]!.layers[0]!, patch);
    expect(() => parseProject(JSON.stringify(bad), p.id)).toThrow();
  }
  expect(() =>
    parseProject(
      JSON.stringify({ ...p, pages: Array(21).fill(p.pages[0]) }),
      p.id,
    ),
  ).toThrow();
});
it("calculates discount before tax and blocks invalid input", () => {
  const bill = originalTemplateDesigns
    .flatMap((d) => d.pages.flatMap((p) => p.layers))
    .find((l) => l.kind === "bill")!;
  expect(
    lines({ ...bill, value: "EUR\n10\n5\nDesign|2|100" }).at(-1),
  ).toContain("189.00");
  expect(() =>
    lines({ ...bill, value: "EUR\n101\n0\nDesign|2|100" }),
  ).toThrow();
});
it("scales pages uniformly and generates bounded certificate sets", async () => {
  const { fitProject, personalize } =
    await import("../packages/text-engine/templates.ts");
  for (const design of designs) {
    const resized = fitProject(project(design), 612, 792);
    expect(parseProject(JSON.stringify(resized), design.id).width).toBe(612);
  }
  const certificate = originalTemplateDesigns.find(
    (d) => d.id === "honours-award",
  )!.pages[0]!;
  expect(
    personalize(certificate, "Ada\nLin").map(
      (p) => p.layers.find((l) => l.label === "Recipient")?.value,
    ),
  ).toEqual(["Ada", "Lin"]);
  expect(() => personalize(certificate, "A\n".repeat(21))).toThrow();
});
it("uses proportional bars and literal table cells", async () => {
  const { dataLayers } = await import("../packages/text-engine/templates.ts");
  const layers = dataLayers("A|5\nB|10", true, 595, 842);
  expect(layers[1]!.w * 2).toBe(layers[5]!.w);
  expect(dataLayers("A|B\nX|=1", false, 595, 842).at(-1)!.value).toBe("=1");
  expect(() => dataLayers("A|-5", true, 595, 842)).toThrow();
});

it("keeps at least 1,000 distinct official form sources and their verified previews", () => {
  expect(forms.length).toBeGreaterThanOrEqual(1000);
  expect(new Set(forms.map((f) => f.id)).size).toBe(forms.length);
  expect(new Set(forms.map((f) => f.source)).size).toBe(forms.length);
  const hashes = new Set<string>();
  for (const form of forms) {
    for (const link of [form.source, form.pdf].filter(Boolean)) {
      const url = new URL(link!);
      expect(url.protocol).toBe("https:");
      expect(["www.irs.gov", "www.uscourts.gov", "www.gsa.gov"]).toContain(
        url.hostname,
      );
    }
    if (form.sha256) {
      expect(hashes.has(form.sha256)).toBe(false);
      hashes.add(form.sha256);
      expect(
        existsSync(
          "apps/web/public/templates-previews/forms/" + form.id + ".png",
        ),
      ).toBe(true);
    }
  }
});

it("keeps at least 1,000 openly licensed community templates with previews and credit", () => {
  expect(communityTemplates.length).toBeGreaterThanOrEqual(1000);
  const ids = communityTemplates.map((t) => t.id);
  expect(new Set(ids).size).toBe(ids.length);
  const permissive =
    /^(MIT|MIT-0|Unlicense|Apache-2\.0|0BSD|ISC|BSD-[23]-Clause|CC-BY-[34]\.0|CC0-1\.0|BSL-1\.0)$/;
  const hashes = new Set<string>();
  for (const template of communityTemplates) {
    expect(template.author, template.id).toBeTruthy();
    expect(template.author, template.id).not.toContain("@");
    for (const part of template.license.split(" AND "))
      expect(
        part.split(" OR ").some((id) => permissive.test(id)),
        template.id,
      ).toBe(true);
    const links = communityLinks(template);
    for (const link of [links.open, links.download, links.page])
      expect(new URL(link).protocol).toBe("https:");
    const file = readFileSync(
      "apps/web/public" + communityPreview(template.id),
    );
    expect(file.subarray(8, 12).toString(), template.id).toBe("WEBP");
    hashes.add(createHash("sha256").update(file).digest("hex"));
  }
  expect(hashes.size).toBe(communityTemplates.length);
});
