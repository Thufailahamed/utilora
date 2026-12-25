import { describe, expect, it } from "vitest";
import {
  IMAGE_CONTENT_SERIES,
  IMAGE_DEMO_FIXTURES,
  IMAGE_MARKETING_SCENARIOS,
  imageMarketingScenario,
} from "../packages/tool-registry/image-marketing.ts";
import { registry } from "../packages/tool-registry/index.ts";
import { IMAGE_TOOL_IDS } from "../packages/tool-registry/image-tools/index.ts";
import {
  TRANSFER_MAPPINGS,
  findCompatibleTools,
  prepareTransferInput,
  transferFromFile,
} from "../packages/tool-transfer/index.ts";
import { examplePngBytes } from "../packages/tool-registry/fixtures.ts";

describe("Phase 4 marketing content readiness", () => {
  it("prepares one deterministic scenario for every published image tool", () => {
    const imageTools = registry.filter((tool) => tool.category === "image");
    expect(IMAGE_CONTENT_SERIES.name).toBe("One Tool a Day");
    expect(IMAGE_CONTENT_SERIES.status).toBe("prepared-not-published");
    expect(IMAGE_MARKETING_SCENARIOS).toHaveLength(imageTools.length);
    const scenarioIds = new Set(
      IMAGE_MARKETING_SCENARIOS.map((item) => item.toolId),
    );
    expect([...scenarioIds].sort()).toEqual([...IMAGE_TOOL_IDS].sort());
    const fixtureIds = new Set(
      IMAGE_DEMO_FIXTURES.map((fixture) => fixture.id),
    );
    for (const scenario of IMAGE_MARKETING_SCENARIOS) {
      expect(scenario.tutorialTitle.length).toBeGreaterThan(10);
      expect(scenario.shortDescription.length).toBeGreaterThan(10);
      expect(scenario.problem.length).toBeGreaterThan(20);
      expect(scenario.useCase.length).toBeGreaterThan(20);
      expect(scenario.expectedResult.length).toBeGreaterThan(20);
      expect(scenario.canonicalUrl).toMatch(/^\/image\/[a-z0-9-]+$/);
      expect(fixtureIds.has(scenario.fixtureId)).toBe(true);
      expect(scenario.settings.bytes).toBeUndefined();
      expect(scenario.settings.files).toBeUndefined();
      expect(scenario.demonstrationStatus).toBe("automated-test-covered");
      expect(scenario.recordingHint).toContain("e2e/phase4.spec.ts");
    }
    const urls = new Set(
      IMAGE_MARKETING_SCENARIOS.map((item) => item.canonicalUrl),
    );
    expect(urls.size).toBe(IMAGE_MARKETING_SCENARIOS.length);
    for (const fixture of IMAGE_DEMO_FIXTURES) {
      expect(fixture.origin).not.toMatch(/private user/i);
      expect(fixture.origin.toLowerCase()).toMatch(/generated|original/);
    }
    const priorities = IMAGE_MARKETING_SCENARIOS.filter(
      (scenario) => scenario.priority >= 4,
    );
    expect(priorities.length).toBeGreaterThanOrEqual(10);
    expect(
      priorities.some(
        (scenario) => scenario.toolId === "image_remove_background",
      ),
    ).toBe(true);
    expect(
      priorities.some((scenario) => scenario.toolId === "passport_photo"),
    ).toBe(true);
    expect(imageMarketingScenario("image_compare")?.beforeAfterPreview).toBe(
      true,
    );
  });
});

describe("Phase 4 image developer/tooling integrations", () => {
  it("maps single-image results to compatible image follow-up tools without mapping multi-file-only tools", () => {
    const record = {
      id: "transfer_phase4_image",
      ownerId: "owner",
      sourceToolId: "image_converter",
      createdAt: 0,
      expiresAt: Date.now() + 60_000,
      payload: transferFromFile({
        name: "converted.webp",
        mime: "image/webp",
        bytes: Uint8Array.from(examplePngBytes),
      }),
    };
    const targets = findCompatibleTools(record).map((target) => target.toolId);
    expect(targets).toContain("image_compressor");
    expect(targets).toContain("image_cropper");
    expect(targets).toContain("image_watermark");
    expect(targets).toContain("image_remove_metadata");
    expect(targets).toContain("image_inspector");
    expect(targets).toContain("compress_webp");
    expect(targets).not.toContain("image_combine");
    expect(targets).not.toContain("photo_collage");
    expect(targets).not.toContain("bulk_image_compressor");
    expect(targets).not.toContain("social_media_resizer");
    for (const toolId of [
      "image_watermark",
      "image_remove_metadata",
      "compress_webp",
      "image_palette",
      "passport_photo",
    ]) {
      expect(TRANSFER_MAPPINGS[toolId]).toBeTruthy();
    }
  });

  it("prepares structured fileId transfer inputs for new image tools", async () => {
    const record = {
      id: "transfer_phase4_image_2",
      ownerId: "owner",
      sourceToolId: "image_converter",
      createdAt: 0,
      expiresAt: Date.now() + 60_000,
      payload: transferFromFile({
        name: "converted.png",
        mime: "image/png",
        bytes: Uint8Array.from(examplePngBytes),
      }),
    };
    const prepared = await prepareTransferInput(
      record,
      "image_remove_metadata",
      async (file) => {
        expect(file.name).toBe("converted.png");
        return "tmp_transfer_file_phase4";
      },
    );
    expect(prepared).toMatchObject({
      toolId: "image_remove_metadata",
      href: "/image/remove-metadata",
      inputs: { fileId: "tmp_transfer_file_phase4" },
    });
  });

  it("keeps image tool definitions free of fake AI claims and placeholder markers", () => {
    for (const tool of registry.filter((item) => item.category === "image")) {
      const copy = `${tool.name} ${tool.description}`.toLowerCase();
      expect(copy).not.toMatch(/ai-powered|magic ai|placeholder|coming soon/);
      expect(tool.processing?.engine).toBeTruthy();
    }
    const background = registry.find(
      (tool) => tool.id === "image_remove_background",
    )!;
    expect(background.processing?.notes?.join(" ")).toMatch(/U²-Netp/);
    const ocr = registry.find((tool) => tool.id === "image_ocr")!;
    expect(ocr.platforms).not.toContain("api");
    expect(ocr.processing?.wasm).toBe(true);
  });
});
