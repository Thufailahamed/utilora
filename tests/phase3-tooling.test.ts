import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  PDF_TOOL_IDS,
  PDF_TOOL_SCHEMAS,
} from "../packages/sdk-typescript/pdf-tools.generated.ts";
import { registry } from "../packages/tool-registry/index.ts";
import {
  findCompatibleTools,
  prepareTransferInput,
  transferFromFile,
} from "../packages/tool-transfer/index.ts";
import { examplePdfBytes } from "../packages/tool-registry/fixtures.ts";

describe("Phase 3 developer tooling", () => {
  it("keeps generated TypeScript and Python PDF SDK types in sync with the registry", () => {
    const pdfTools = registry.filter((tool) => tool.category === "pdf");
    expect(PDF_TOOL_IDS).toHaveLength(47);
    expect(pdfTools).toHaveLength(47);
    expect([...PDF_TOOL_IDS].sort()).toEqual(
      pdfTools.map((tool) => tool.id).sort(),
    );
    for (const tool of pdfTools) {
      const schema = PDF_TOOL_SCHEMAS[tool.id];
      expect(schema, tool.id).toBeTruthy();
      expect(schema.name).toBe(tool.name);
      expect(schema.inputSchema).toHaveProperty("type", "object");
      expect(schema.outputSchema).toHaveProperty("type", "object");
    }
    const python = readFileSync(
      "sdks/python/utilora/pdf_tools_generated.py",
      "utf8",
    );
    expect(python).toContain("PDF_TOOL_IDS");
    expect(python).toContain("pdf_compress_to_size");
    expect(python).toContain("pdf_compare");
  });

  it("offers local PDF transfers for single-file follow-up tools and multi-image creation", () => {
    const record = {
      id: "transfer_pdf_test",
      ownerId: "owner",
      sourceToolId: "pdf_compress",
      createdAt: 0,
      expiresAt: Date.now() + 60_000,
      payload: transferFromFile({
        name: "result.pdf",
        mime: "application/pdf",
        bytes: Uint8Array.from(examplePdfBytes),
      }),
    };
    const targets = findCompatibleTools(record).map((target) => target.toolId);
    expect(targets).toContain("pdf_split");
    expect(targets).toContain("pdf_protect");
    expect(targets).toContain("pdf_to_text");
    expect(targets).toContain("pdf_sign");
    expect(targets).toContain("pdf_ocr");
    // Multi-file merge/compare tools are intentionally not offered as one-click
    // transfer targets because they require more than one document.
    expect(targets).not.toContain("pdf_merge");
    expect(targets).not.toContain("pdf_compare");
  });

  it("prepares structured fileId inputs for PDF transfer targets", async () => {
    const record = {
      id: "transfer_pdf_test_2",
      ownerId: "owner",
      sourceToolId: "pdf_compress",
      createdAt: 0,
      expiresAt: Date.now() + 60_000,
      payload: transferFromFile({
        name: "result.pdf",
        mime: "application/pdf",
        bytes: Uint8Array.from(examplePdfBytes),
      }),
    };
    const prepared = await prepareTransferInput(
      record,
      "pdf_split",
      async (file) => {
        expect(file.name).toBe("result.pdf");
        return "tmp_transfer_file_001";
      },
    );
    expect(prepared).toMatchObject({
      toolId: "pdf_split",
      href: "/pdf/split",
      inputs: { fileId: "tmp_transfer_file_001" },
    });
  });

  it("exposes remote execution only for Worker-feasible PDF tools", () => {
    const excluded = registry
      .filter(
        (tool) => tool.category === "pdf" && !tool.platforms.includes("api"),
      )
      .map((tool) => tool.id)
      .sort();
    expect(excluded).toEqual(
      [
        "pdf_webp_to_pdf",
        "pdf_images_to_pdf",
        "pdf_to_jpg",
        "pdf_to_png",
        "pdf_to_webp",
        "pdf_to_word",
        "pdf_to_excel",
        "pdf_to_powerpoint",
        "pdf_extract_images",
        "pdf_redact",
        "pdf_compress",
        "pdf_compress_to_size",
        "pdf_ocr",
        "pdf_compare",
      ].sort(),
    );
    for (const tool of registry.filter((item) => item.category === "pdf")) {
      if (tool.platforms.includes("api"))
        expect(tool.environments).toContain("worker");
      else {
        expect(tool.platforms).not.toContain("remote-mcp");
        expect(tool.environments).not.toContain("worker");
      }
    }
  });
});
