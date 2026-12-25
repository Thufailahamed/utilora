import { describe, expect, it } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { parseProject } from "@utilora/text-engine/templates";
import {
  designs,
  originalTemplateDesigns,
  project,
} from "../tool-registry/templates.ts";
import {
  LICENSE_RULES,
  buildAttribution,
  detectLicenseConflicts,
  licenseReview,
  normalizeLicense,
} from "./licenses.ts";
import {
  canTransition,
  nextReviewState,
  assertTransition,
} from "./lifecycle.ts";
import {
  canApprovePublication,
  findDuplicates,
  fingerprintProject,
  scoreQuality,
  tokenSet,
} from "./quality.ts";
import { collectionManifest } from "./collection.generated.ts";
import { templateSources } from "./sources.ts";
import { odfAdapter } from "./adapters/odf.ts";
import { ooxmlAdapter } from "./adapters/ooxml.ts";
import { svgAdapter } from "./adapters/svg.ts";
import { markdownAdapter } from "./adapters/markup.ts";
import { htmlAdapter } from "./adapters/html.ts";
import { jsonResumeAdapter } from "./adapters/json.ts";
import { latexAdapter } from "./adapters/latex.ts";
import { typstAdapter } from "./adapters/typst.ts";
import { cssAdapter, pdfAdapter, rasterAdapter } from "./adapters/formats.ts";
import { existsSync } from "node:fs";
import { join } from "node:path";

function zip(files: Record<string, string | Uint8Array>): Uint8Array {
  const input: Record<string, Uint8Array> = {};
  for (const [name, value] of Object.entries(files))
    input[name] = typeof value === "string" ? strToU8(value) : value;
  return zipSync(input);
}
const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z2ZkAAAAASUVORK5CYII=";

const ODF_NS = `xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0" office:version="1.3"`;

function odfStyles() {
  return `<?xml version="1.0" encoding="UTF-8"?><office:document-styles ${ODF_NS}><office:font-face-decls><style:font-face style:name="Liberation Sans" svg:font-family="Liberation Sans"/></office:font-face-decls><office:styles/><office:automatic-styles><style:page-layout style:name="pm1"><style:page-layout-properties fo:page-width="21cm" fo:page-height="29.7cm" fo:margin-top="2cm" fo:margin-bottom="2cm" fo:margin-left="2cm" fo:margin-right="2cm"/></style:page-layout></office:automatic-styles></office:document-styles>`;
}
function odfMeta(extra = "") {
  return `<?xml version="1.0" encoding="UTF-8"?><office:document-meta ${ODF_NS}><office:meta><dc:title>Sample ODF</dc:title><dc:creator>Test Author</dc:creator><dc:language>en</dc:language><dc:description>${extra}</dc:description></office:meta></office:document-meta>`;
}
function odfManifest(type: string, extra = "") {
  return `<?xml version="1.0" encoding="UTF-8"?><manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.3"><manifest:file-entry manifest:full-path="/" manifest:media-type="${type}"/>${extra}</manifest:manifest>`;
}
function odfPackage(
  content: string,
  options: {
    styles?: string;
    meta?: string;
    type?: string;
    extra?: Record<string, string | Uint8Array>;
  } = {},
) {
  const type =
    options.type ?? "application/vnd.oasis.opendocument.text-template";
  return zip({
    mimetype: type,
    "META-INF/manifest.xml": odfManifest(type),
    "content.xml": content,
    "styles.xml": options.styles ?? odfStyles(),
    "meta.xml": options.meta ?? odfMeta(),
    ...(options.extra ?? {}),
  });
}

describe("source registry and licensing", () => {
  it("contains unique researched sources with completion fields", () => {
    expect(templateSources.length).toBeGreaterThanOrEqual(25);
    expect(new Set(templateSources.map((source) => source.id)).size).toBe(
      templateSources.length,
    );
    const ids = new Set(templateSources.map((source) => source.id));
    for (const required of [
      "libreoffice-extensions",
      "apache-openoffice-templates",
      "overleaf-gallery",
      "typst-universe",
      "google-fonts",
      "wikimedia-commons",
      "openclipart",
      "svg-repo",
      "public-domain-vectors",
      "slidescarnival",
      "slidesgo",
      "presentationgo",
      "microsoft-create",
      "canva",
      "adobe-express",
      "template-net",
      "vertex42",
      "figma-community",
      "huggingface-datasets",
      "github-permissive-repos",
    ])
      expect(ids.has(required)).toBe(true);
    for (const source of templateSources) {
      expect(source.name).toBeTruthy();
      expect(source.termsUrl).toMatch(/^https:\/\//);
      expect(source.verificationDate).toBe("2026-12-24");
      expect(source.licensePolicy.length).toBeGreaterThan(20);
      expect(["approved", "research-only", "rejected", "deprecated"]).toContain(
        source.status,
      );
      if (source.status === "approved")
        expect(source.methods.length).toBeGreaterThan(0);
      if (source.status === "rejected")
        expect(source.reason.length).toBeGreaterThan(20);
    }
  });
  it("normalizes explicit licenses and rejects ambiguous or copyleft grants", () => {
    expect(normalizeLicense("CC-BY")).toBe("CC-BY-4.0");
    expect(
      normalizeLicense(
        "Creative Commons Attribution License, version 4.0 or later",
      ),
    ).toBe("CC-BY-4.0");
    expect(normalizeLicense("CC0")).toBe("CC0-1.0");
    expect(normalizeLicense("MIT")).toBe("MIT");
    expect(normalizeLicense("MIT No Attribution")).toBe("MIT-0");
    expect(normalizeLicense("Apache-2.0")).toBe("Apache-2.0");
    expect(normalizeLicense("BSD-3-Clause")).toBe("BSD-3-Clause");
    expect(normalizeLicense("BSD")).toBe("UNKNOWN");
    expect(normalizeLicense("GPL-3.0")).toBe("PROPRIETARY");
    expect(normalizeLicense("")).toBe("NOASSERTION");
    expect(licenseReview("CC-BY-4.0").eligible).toBe(true);
    expect(licenseReview("CC-BY-SA-4.0").requiresManualReview).toBe(true);
    expect(licenseReview("PROPRIETARY").eligible).toBe(false);
    expect(LICENSE_RULES["CC0-1.0"].attribution).toBe(false);
  });
  it("detects conflicts between a source-page license and embedded notices", () => {
    expect(
      detectLicenseConflicts("CC-BY-4.0", [
        { where: "meta.xml", text: "Licence CC by - sa" },
      ]),
    ).not.toEqual([]);
    expect(
      detectLicenseConflicts("CC-BY-4.0", [
        {
          where: "meta.xml",
          text: "Licensed under Creative Commons Attribution 4.0",
        },
      ]),
    ).toEqual([]);
    expect(
      detectLicenseConflicts("CC-BY-4.0", [
        {
          where: "meta.xml",
          text: "created by Ron Faile and licensed under CC0",
        },
      ]),
    ).not.toEqual([]);
    expect(
      detectLicenseConflicts("CC0-1.0", [
        {
          where: "meta.xml",
          text: "Creative Commons Zero 1.0 public domain dedication",
        },
      ]),
    ).toEqual([]);
  });
  it("builds attribution text and evidence-backed review decisions", () => {
    const attribution = buildAttribution({
      author: "Test Author",
      authorEvidence: "LICENSE",
      sourceTitle: "Sample",
      sourceUrl: "https://example.com/sample",
      license: "CC-BY-4.0",
      modified: true,
    });
    expect(attribution.requirement).toBe("credit");
    expect(attribution.text).toContain("Test Author");
    expect(attribution.text).toContain("adapted");
    expect(
      nextReviewState({
        sourceStatus: "approved",
        licenseAutoApprove: true,
        shareAlike: false,
        conflicts: [],
        licenseEvidenceComplete: true,
        authorPresent: true,
      }),
    ).toMatchObject({ state: "approved_for_import" });
    expect(
      nextReviewState({
        sourceStatus: "approved",
        licenseAutoApprove: true,
        shareAlike: false,
        conflicts: ["CC BY-SA conflict"],
        licenseEvidenceComplete: true,
        authorPresent: true,
      }),
    ).toMatchObject({ state: "quarantined" });
  });
});

describe("lifecycle and publication gates", () => {
  it("enforces the ordered publication chain and terminal takedown", () => {
    expect(canTransition("discovered", "license_review")).toBe(true);
    expect(canTransition("discovered", "published")).toBe(false);
    expect(canTransition("approved_for_publication", "published")).toBe(true);
    expect(canTransition("published", "takedown")).toBe(true);
    expect(canTransition("takedown", "published")).toBe(false);
    expect(canTransition("quarantined", "license_review")).toBe(true);
    expect(() => assertTransition("discovered", "published")).toThrow();
  });
  it("rejects flat raster-only or missing-author metadata at publication", () => {
    const raster = rasterAdapter.convert({
      id: "raster-test",
      bytes: new Uint8Array(),
      filename: "x.png",
      format: "png",
      title: "Raster test",
      assets: new Map([
        [
          "__raster__",
          {
            pngDataUrl: `data:image/png;base64,${TINY_PNG_BASE64}`,
            width: 1,
            height: 1,
          },
        ],
      ]),
    });
    const quality = scoreQuality({
      project: raster.project,
      sourceFormat: "png",
      license: "CC0-1.0",
      licenseEvidence: {
        sourceUrl: "https://example.com/source",
        sourceField: "LICENSE",
        sourceValue: "CC0",
        verifiedAt: "2026-12-24",
        embeddedLicenseNotices: [],
        conflicts: [],
      },
      author: "Author",
      authorEvidence: "LICENSE",
      sourceId: "openclipart",
      originalSourceUrl: "https://example.com/source",
      conversion: {
        editableFeatures: raster.editableFeatures,
        limitations: raster.limitations,
        sourceFormat: "png",
      },
    });
    expect(quality.flags).toContain("flattened-image-only");
    const gate = canApprovePublication({
      candidateId: "cand-raster",
      title: "Raster",
      description: "desc",
      category: "Posters",
      subcategory: "Poster",
      tags: [],
      style: "Modern",
      intendedUse: "test",
      language: "en",
      width: raster.project.width,
      height: raster.project.height,
      pageCount: 1,
      editableFeatures: raster.editableFeatures,
      exportFormats: ["PNG"],
      originalSourceUrl: "https://example.com/source",
      originalFileUrl: "https://example.com/x.png",
      originalAuthor: "Author",
      authorEvidence: "LICENSE",
      license: "CC0-1.0",
      licenseUrl: LICENSE_RULES["CC0-1.0"].url,
      licenseEvidence: {
        sourceUrl: "https://example.com/source",
        sourceField: "LICENSE",
        sourceValue: "CC0",
        verifiedAt: "2026-12-24",
        embeddedLicenseNotices: [],
        conflicts: [],
      },
      attribution: buildAttribution({
        author: "Author",
        authorEvidence: "LICENSE",
        sourceTitle: "Raster",
        sourceUrl: "https://example.com/source",
        license: "CC0-1.0",
        modified: true,
      }),
      importDate: "2026-12-24",
      qualityScore: quality.total,
      quality,
      publicationStatus: "quality_review",
      sourceId: "openclipart",
      sourceName: "Openclipart",
      sourceFormat: "png",
      sourceSha256: "abc",
      sourceBytes: 1,
      conversionLimitations: raster.limitations,
      collections: [],
      duplicates: [],
    });
    expect(gate.approved).toBe(false);
    expect(gate.reasons.join(" ")).toMatch(
      /flattened|Editable|Quality score|Content usefulness/,
    );
  });
});

describe("duplicate detection and quality fingerprints", () => {
  it("detects a minor color variant as a duplicate while keeping a distinct layout", () => {
    const baseDesign = originalTemplateDesigns.find(
      (design) => design.id === "field-resume",
    )!;
    const base = project(baseDesign);
    const recolored = structuredClone(base);
    for (const page of recolored.pages) {
      page.background = "#f7f7f7";
      for (const layer of page.layers) {
        if (layer.color.toLowerCase() === "#181818") layer.color = "#26428b";
        if (layer.color.toLowerCase() === "#d3fa72") layer.color = "#f1f1ef";
      }
    }
    const bytes = new Uint8Array([1, 2, 3]);
    const fpBase = fingerprintProject(base, bytes);
    const fpRecolored = fingerprintProject(
      recolored,
      new Uint8Array([1, 2, 4]),
    );
    expect(fpBase.structureHash).toBe(fpRecolored.structureHash);
    expect(fpBase.colorIndependentLayoutHash).toBe(
      fpRecolored.colorIndependentLayoutHash,
    );
    const matches = findDuplicates(
      {
        id: "cand-variant",
        fingerprints: fpRecolored,
        tokens: tokenSet(recolored),
        pages: recolored.pages.length,
      },
      [
        {
          id: "cand-base",
          fingerprints: fpBase,
          tokens: tokenSet(base),
          pages: base.pages.length,
        },
      ],
    );
    expect(matches.length).toBe(1);
    expect(matches[0]!.kind).toBe("normalized-content");
    const other = project(
      originalTemplateDesigns.find((design) => design.id === "scope-proposal")!,
    );
    expect(
      findDuplicates(
        {
          id: "cand-other",
          fingerprints: fingerprintProject(other, new Uint8Array([9])),
          tokens: tokenSet(other),
          pages: other.pages.length,
        },
        [
          {
            id: "cand-base",
            fingerprints: fpBase,
            tokens: tokenSet(base),
            pages: base.pages.length,
          },
        ],
      ),
    ).toEqual([]);
  });
  it("scores validated editable designs highly and flags missing content", () => {
    const design = originalTemplateDesigns.find(
      (item) => item.id === "honours-award",
    )!;
    const p = project(design);
    const quality = scoreQuality({
      project: p,
      sourceFormat: "utilora-v1",
      license: "Utilora-Original",
      licenseEvidence: {
        sourceUrl: "https://utilora.com/templates",
        sourceField: "original authoring",
        sourceValue: "Utilora original",
        verifiedAt: "2026-12-24",
        embeddedLicenseNotices: [],
        conflicts: [],
      },
      author: "Utilora",
      authorEvidence: "Original authoring",
      sourceId: "utilora-original",
      originalSourceUrl: "https://utilora.com/templates",
      conversion: {
        editableFeatures: ["text", "shapes"],
        limitations: [],
        sourceFormat: "utilora-v1",
      },
    });
    expect(quality.total).toBeGreaterThan(80);
    expect(quality.grade).toBe("A");
    const empty = {
      ...p,
      pages: [{ background: "#ffffff", layers: [] }],
    };
    const bad = scoreQuality({
      project: empty,
      sourceFormat: "utilora-v1",
      license: "Utilora-Original",
      licenseEvidence: {
        sourceUrl: "https://utilora.com/templates",
        sourceField: "original authoring",
        sourceValue: "Utilora original",
        verifiedAt: "2026-12-24",
        embeddedLicenseNotices: [],
        conflicts: [],
      },
      author: "Utilora",
      authorEvidence: "Original authoring",
      sourceId: "utilora-original",
      originalSourceUrl: "https://utilora.com/templates",
      conversion: {
        editableFeatures: [],
        limitations: ["empty"],
        sourceFormat: "utilora-v1",
      },
    });
    expect(bad.flags).toContain("empty-page");
    expect(bad.total).toBeLessThan(55);
  });
});

describe("ODF import adapter", () => {
  it("converts an OTT template with headings, paragraphs, lists and author metadata", () => {
    const content = `<?xml version="1.0" encoding="UTF-8"?><office:document-content ${ODF_NS}><office:body><office:text><text:h text:style-name="Heading_20_1" text:outline-level="1">Profile</text:h><text:p text:style-name="Standard">Hello <text:span text:style-name="T1">world</text:span> from ODF.</text:p><text:list><text:list-item><text:p>First item</text:p></text:list-item><text:list-item><text:p>Second item</text:p></text:list-item></text:list></office:text></office:body></office:document-content>`;
    const result = odfAdapter.convert({
      id: "odf-ott-test",
      bytes: odfPackage(content, {
        meta: odfMeta("Licensed under CC-BY 4.0."),
      }),
      filename: "sample.ott",
      format: "ott",
      title: "ODF Sample",
    });
    const parsed = parseProject(JSON.stringify(result.project), "odf-ott-test");
    const text = parsed.pages
      .flatMap((page) =>
        page.layers.filter((l) => l.kind === "text").map((l) => l.value),
      )
      .join("\n");
    expect(text).toContain("Profile");
    expect(text).toContain("Hello world from ODF.");
    expect(text).toContain("First item");
    expect(result.metadata.author).toBe("Test Author");
    expect(result.metadata.licenseNotices.join(" ")).toContain("CC-BY");
    expect(result.limitations.join(" ")).toMatch(
      /Flow layout is reconstructed/,
    );
  });
  it("converts an OTS spreadsheet with formulas as static text and preserves sheet pages", () => {
    const type = "application/vnd.oasis.opendocument.spreadsheet-template";
    const content = `<?xml version="1.0" encoding="UTF-8"?><office:document-content ${ODF_NS}><office:body><office:spreadsheet><table:table table:name="Budget"><table:table-column table:style-name="co1"/><table:table-column table:style-name="co1"/><table:table-row><table:table-cell office:value-type="string"><text:p>Item</text:p></table:table-cell><table:table-cell office:value-type="string"><text:p>Cost</text:p></table:table-cell></table:table-row><table:table-row><table:table-cell office:value-type="string"><text:p>Hosting</text:p></table:table-cell><table:table-cell office:value-type="float" office:value="42" table:formula="of:=SUM([.B2])"><text:p>42</text:p></table:table-cell></table:table-row></table:table></office:spreadsheet></office:body></office:document-content>`;
    const styles = `<?xml version="1.0" encoding="UTF-8"?><office:document-styles ${ODF_NS}><office:styles/><office:automatic-styles><style:style style:name="co1" style:family="table-column"><style:table-column-properties style:column-width="5cm"/></style:style><style:page-layout style:name="pm1"><style:page-layout-properties fo:page-width="21cm" fo:page-height="29.7cm" fo:margin-top="1cm" fo:margin-bottom="1cm" fo:margin-left="1cm" fo:margin-right="1cm"/></style:page-layout></office:automatic-styles></office:document-styles>`;
    const result = odfAdapter.convert({
      id: "odf-ots-test",
      bytes: odfPackage(content, { type, styles }),
      filename: "budget.ots",
      format: "ots",
      title: "Budget",
    });
    const parsed = parseProject(JSON.stringify(result.project), "odf-ots-test");
    expect(parsed.pages).toHaveLength(1);
    const text = parsed.pages[0]!.layers.filter((l) => l.kind === "text")
      .map((l) => l.value)
      .join("\n");
    expect(text).toContain("Hosting");
    expect(text).toContain("42");
    expect(result.limitations.join(" ")).toMatch(/formulas are not evaluated/i);
  });
  it("rejects ODF packages containing macros or script event listeners", () => {
    const type = "application/vnd.oasis.opendocument.text-template";
    const content = `<?xml version="1.0" encoding="UTF-8"?><office:document-content ${ODF_NS}><office:body><office:text><text:p><text:execute-macro><office:event-listeners><script:event-listener script:language="ooo:StarBasic"/></office:event-listeners></text:execute-macro>Text</text:p></office:text></office:body></office:document-content>`;
    const withMacro = odfPackage(content, {
      type,
      extra: { "Basic/Standard/Module1.xml": "<script/>" },
    });
    expect(() =>
      odfAdapter.convert({
        id: "odf-macro-test",
        bytes: withMacro,
        filename: "macro.ott",
        format: "ott",
        title: "Macro",
      }),
    ).toThrow(/macro|script/i);
  });
});

describe("OOXML import adapter", () => {
  it("converts DOCX text and metadata and rejects macro-bearing packages", () => {
    const documentXml = `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:bottom="1440" w:left="1440" w:right="1440"/></w:sectPr><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>Overview</w:t></w:r></w:p><w:p><w:r><w:t>Hello from DOCX.</w:t></w:r></w:p></w:body></w:document>`;
    const core = `<?xml version="1.0" encoding="UTF-8"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>DOCX Sample</dc:title><dc:creator>Test Author</dc:creator><dc:description>Licensed under CC0.</dc:description></cp:coreProperties>`;
    const bytes = zip({
      "word/document.xml": documentXml,
      "docProps/core.xml": core,
    });
    const result = ooxmlAdapter.convert({
      id: "ooxml-docx",
      bytes,
      filename: "sample.docx",
      format: "docx",
      title: "DOCX",
    });
    const parsed = parseProject(JSON.stringify(result.project), "ooxml-docx");
    const text = parsed.pages
      .flatMap((p) =>
        p.layers.filter((l) => l.kind === "text").map((l) => l.value),
      )
      .join(" ");
    expect(text).toContain("Overview");
    expect(text).toContain("Hello from DOCX.");
    expect(result.metadata.author).toBe("Test Author");
    expect(result.metadata.licenseNotices.length).toBeGreaterThan(0);
    const macro = zip({
      "word/document.xml": documentXml,
      "word/vbaProject.bin": new Uint8Array([1, 2, 3]),
    });
    expect(() =>
      ooxmlAdapter.convert({
        id: "ooxml-docx-macro",
        bytes: macro,
        filename: "macro.docx",
        format: "docx",
        title: "Macro",
      }),
    ).toThrow(/macro/i);
  });
  it("converts PPTX slides and XLSX sheets", () => {
    const presentation = `<?xml version="1.0" encoding="UTF-8"?><p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:sldSz cx="9144000" cy="5143500"/><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst></p:presentation>`;
    const presRels = `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/></Relationships>`;
    const slide = `<?xml version="1.0" encoding="UTF-8"?><p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:sp><p:spPr><a:xfrm><a:off x="457200" y="457200"/><a:ext cx="3657600" cy="914400"/></a:xfrm><a:prstGeom prst="rect"/><a:solidFill><a:srgbClr val="D3FA72"/></a:solidFill></p:spPr><p:txBody><a:bodyPr anchor="ctr"/><a:p><a:pPr algn="l"/><a:r><a:rPr sz="3600" b="1"/><a:t>Slide headline</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`;
    const pptx = ooxmlAdapter.convert({
      id: "ooxml-pptx",
      bytes: zip({
        "ppt/presentation.xml": presentation,
        "ppt/_rels/presentation.xml.rels": presRels,
        "ppt/slides/slide1.xml": slide,
      }),
      filename: "sample.pptx",
      format: "pptx",
      title: "PPTX",
    });
    const slideProject = parseProject(
      JSON.stringify(pptx.project),
      "ooxml-pptx",
    );
    expect(
      slideProject.pages[0]!.layers.some(
        (l) => l.kind === "text" && l.value.includes("Slide"),
      ),
    ).toBe(true);
    expect(
      slideProject.pages[0]!.layers.some(
        (l) => l.kind === "rect" && l.color === "#d3fa72",
      ),
    ).toBe(true);
    const workbook = `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Budget" sheetId="1" r:id="rId1"/></sheets></workbook>`;
    const workbookRels = `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`;
    const sheet = `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Item</t></is></c><c r="B1" t="inlineStr"><is><t>Cost</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>Hosting</t></is></c><c r="B2"><v>42</v><f>SUM(B2)</f></c></row></sheetData></worksheet>`;
    const xlsx = ooxmlAdapter.convert({
      id: "ooxml-xlsx",
      bytes: zip({
        "xl/workbook.xml": workbook,
        "xl/_rels/workbook.xml.rels": workbookRels,
        "xl/worksheets/sheet1.xml": sheet,
      }),
      filename: "sample.xlsx",
      format: "xlsx",
      title: "XLSX",
    });
    const sheetProject = parseProject(
      JSON.stringify(xlsx.project),
      "ooxml-xlsx",
    );
    const gridText = sheetProject.pages[0]!.layers.filter(
      (l) => l.kind === "text",
    )
      .map((l) => l.value)
      .join("\n");
    expect(gridText).toContain("Hosting");
    expect(xlsx.limitations.join(" ")).toMatch(/formulas are not evaluated/i);
  });
});

describe("SVG, markup and reconstructed-format adapters", () => {
  it("sanitizes SVG and converts shapes and text", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><title>Vector sample</title><metadata><dc:creator xmlns:dc="http://purl.org/dc/elements/1.1/">Vector Author</dc:creator></metadata><rect x="20" y="20" width="560" height="360" fill="#d3fa72"/><ellipse cx="300" cy="200" rx="80" ry="50" fill="#181818"/><text x="300" y="90" font-size="28" font-family="Georgia" fill="#181818" text-anchor="middle">Vector title</text></svg>`;
    const result = svgAdapter.convert({
      id: "svg-sample",
      bytes: strToU8(svg),
      filename: "sample.svg",
      format: "svg",
      title: "SVG",
    });
    const parsed = parseProject(JSON.stringify(result.project), "svg-sample");
    expect(parsed.pages[0]!.layers.some((l) => l.kind === "rect")).toBe(true);
    expect(parsed.pages[0]!.layers.some((l) => l.kind === "ellipse")).toBe(
      true,
    );
    expect(
      parsed.pages[0]!.layers.some(
        (l) => l.kind === "text" && l.value === "Vector title",
      ),
    ).toBe(true);
    expect(result.metadata.author).toBe("Vector Author");
    for (const unsafe of [
      `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg"><rect onclick="alert(1)" width="10" height="10"/></svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg"><image href="https://example.com/x.png"/></svg>`,
      `<!DOCTYPE svg [<!ENTITY x "y">]><svg xmlns="http://www.w3.org/2000/svg"/>`,
      `<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><div>bad</div></foreignObject></svg>`,
    ]) {
      expect(() =>
        svgAdapter.convert({
          id: "svg-unsafe",
          bytes: strToU8(unsafe),
          filename: "unsafe.svg",
          format: "svg",
          title: "Unsafe",
        }),
      ).toThrow();
    }
  });
  it("converts Markdown, HTML, JSON Resume, LaTeX, Typst and CSS into valid editable projects", async () => {
    const md = markdownAdapter().convert({
      id: "md-test",
      bytes: strToU8(
        "---\ntitle: Sample CV\nauthor: Test Author\nlicense: CC0\n---\n# Sample CV\n\n## Experience\n\n- Built a **library** tool\n- Wrote [docs](https://example.com/docs)\n\n| Role | Year |\n| --- | --- |\n| Designer | 2026 |\n",
      ),
      filename: "cv.md",
      format: "md",
      title: "Markdown Sample",
    });
    const mdProject = parseProject(JSON.stringify(md.project), "md-test");
    expect(
      mdProject.pages[0]!.layers.some(
        (l) => l.kind === "text" && l.value.includes("Sample CV"),
      ),
    ).toBe(true);
    expect(md.metadata.author).toBe("Test Author");
    expect(md.metadata.licenseNotices.join(" ")).toContain("CC0");
    const html = htmlAdapter().convert({
      id: "html-test",
      bytes: strToU8(
        "<html lang='fr'><head><title>HTML Sample</title><meta name='author' content='HTML Author'><meta name='license' content='CC-BY-4.0'><style>:root{--accent:#112233}</style></head><body><script>alert(1)</script><h1>HTML Title</h1><p>Hello <strong>world</strong>.</p><ul><li>One</li><li>Two</li></ul></body></html>",
      ),
      filename: "sample.html",
      format: "html",
      title: "HTML",
    });
    const htmlProject = parseProject(JSON.stringify(html.project), "html-test");
    expect(JSON.stringify(htmlProject)).not.toContain("alert(1)");
    expect(
      htmlProject.pages[0]!.layers.some(
        (l) => l.kind === "text" && l.value.includes("HTML Title"),
      ),
    ).toBe(true);
    expect(html.metadata.author).toBe("HTML Author");
    const resume = jsonResumeAdapter.convert({
      id: "jsonresume-test",
      bytes: strToU8(
        JSON.stringify({
          basics: {
            name: "Jordan Avery",
            label: "Designer",
            email: "jordan@example.com",
            summary: "Designs clear public services.",
            location: { city: "Portland" },
            profiles: [
              {
                network: "GitHub",
                username: "jordan",
                url: "https://example.com/jordan",
              },
            ],
          },
          work: [
            {
              name: "Alder Studio",
              position: "Senior Designer",
              startDate: "2022-01",
              endDate: "Present",
              highlights: ["Led booking redesign", "Improved accessibility"],
            },
          ],
          education: [
            {
              institution: "State University",
              studyType: "BFA",
              area: "Design",
              startDate: "2014",
              endDate: "2018",
            },
          ],
          skills: [{ name: "Research", keywords: ["Interviews", "Testing"] }],
        }),
      ),
      filename: "resume.json",
      format: "json",
      title: "JSON Resume",
    });
    const resumeProject = parseProject(
      JSON.stringify(resume.project),
      "jsonresume-test",
    );
    const resumeText = resumeProject.pages
      .flatMap((p) =>
        p.layers.filter((l) => l.kind === "text").map((l) => l.value),
      )
      .join("\n");
    expect(resumeText).toContain("Jordan Avery");
    expect(resumeText).toContain("Alder Studio");
    expect(resume.limitations.join(" ")).toMatch(/theme CSS/i);
    const tex = latexAdapter().convert({
      id: "tex-test",
      bytes: strToU8(
        "\\documentclass{article}\\begin{document}\\name{Alex Morgan}\\email{alex@example.com}\\section{Experience}\\datedsubsection{Designer}{Alder Lab}{2022--2025}\\begin{itemize}\\item Led a redesign\\item Tested prototypes\\end{itemize}\\end{document}",
      ),
      filename: "cv.tex",
      format: "tex",
      title: "LaTeX",
    });
    const texProject = parseProject(JSON.stringify(tex.project), "tex-test");
    const texText = texProject.pages
      .flatMap((p) =>
        p.layers.filter((l) => l.kind === "text").map((l) => l.value),
      )
      .join("\n");
    expect(texText).toContain("Alex Morgan");
    expect(texText).toContain("Led a redesign");
    expect(tex.limitations.join(" ")).toMatch(/not compiled/i);
    const typ = typstAdapter().convert({
      id: "typ-test",
      bytes: strToU8(
        '#let name = "Jordan Avery"\n#let email = "jordan@example.com"\n#let accent = rgb("#26428b")\n#show: resume.with(author: name, email: email, accent-color: "#26428b")\n= Jordan Avery\n== Experience\n#work(title: "Senior Designer", company: "Alder Studio", dates: "2022 - Present")\n- Led a booking redesign\n- Improved accessibility\n',
      ),
      filename: "main.typ",
      format: "typ",
      title: "Typst",
    });
    const typProject = parseProject(JSON.stringify(typ.project), "typ-test");
    const typText = typProject.pages
      .flatMap((p) =>
        p.layers.filter((l) => l.kind === "text").map((l) => l.value),
      )
      .join("\n");
    expect(typText).toContain("Jordan Avery");
    expect(typText).toContain("Alder Studio");
    expect(typ.limitations.join(" ")).toMatch(
      /compiler and layout engine were not run/i,
    );
    const css = cssAdapter.convert({
      id: "css-test",
      bytes: strToU8(
        ":root { --accent: #d3fa72; --ink: #181818; } body { font-family: Georgia, serif; font-size: 16px; color: var(--ink); }",
      ),
      filename: "theme.css",
      format: "css",
      title: "Theme CSS",
    });
    const cssProject = parseProject(JSON.stringify(css.project), "css-test");
    expect(
      cssProject.pages[0]!.layers.some(
        (l) => l.kind === "rect" && l.color === "#d3fa72",
      ),
    ).toBe(true);
    expect(css.limitations.join(" ")).toMatch(/specimen/i);
  });
  it("reconstructs positioned PDF text and labels flattened raster honestly", async () => {
    const pdf = pdfAdapter.convert({
      id: "pdf-test",
      bytes: new Uint8Array([37, 80, 68, 70]),
      filename: "sample.pdf",
      format: "pdf",
      title: "PDF Sample",
      pdfPages: [
        {
          width: 595,
          height: 842,
          lines: [
            {
              text: "Reconstructed PDF heading",
              x: 50,
              y: 760,
              width: 260,
              height: 24,
              fontSize: 24,
            },
            {
              text: "Body line in the PDF",
              x: 50,
              y: 710,
              width: 180,
              height: 11,
              fontSize: 11,
            },
          ],
        },
      ],
    });
    const pdfProject = parseProject(JSON.stringify(pdf.project), "pdf-test");
    expect(
      pdfProject.pages[0]!.layers.filter((l) => l.kind === "text"),
    ).toHaveLength(2);
    expect(pdf.limitations.join(" ")).toMatch(/plain backgrounds/i);
    const raster = rasterAdapter.convert({
      id: "raster-test",
      bytes: new Uint8Array(),
      filename: "sample.png",
      format: "png",
      title: "Raster",
      assets: new Map([
        [
          "__raster__",
          {
            pngDataUrl: `data:image/png;base64,${TINY_PNG_BASE64}`,
            width: 1,
            height: 1,
          },
        ],
      ]),
    });
    parseProject(JSON.stringify(raster.project), "raster-test");
    expect(raster.limitations.join(" ")).toMatch(/not editable/i);
  });
});

describe("verified collection manifest", () => {
  it("keeps published counts, licensing evidence and canonical registry consistent", () => {
    const manifest = collectionManifest;
    expect(manifest.summary.publishedTemplates).toBe(90);
    expect(manifest.summary.publishedTemplates).toBe(
      manifest.summary.importedPublishedTemplates +
        manifest.summary.originalTemplates,
    );
    expect(manifest.summary.originalTemplates).toBe(0);
    const published = manifest.candidates.filter(
      (candidate) => candidate.lifecycle === "published",
    );
    expect(published).toHaveLength(manifest.summary.importedPublishedTemplates);
    const repoDesigns = designs;
    expect(repoDesigns).toHaveLength(manifest.summary.publishedTemplates);
    expect(new Set(repoDesigns.map((design) => design.id)).size).toBe(
      repoDesigns.length,
    );
    for (const design of repoDesigns) {
      expect(design.title.length).toBeGreaterThan(1);
      expect(design.description.length).toBeGreaterThan(20);
      expect(design.license).toBeTruthy();
      expect(design.pages.length).toBeGreaterThan(0);
      expect(design.pages.length).toBeLessThanOrEqual(20);
      for (const page of design.pages) {
        expect(page.layers.length).toBeLessThanOrEqual(80);
        expect(page.layers.some((layer) => layer.kind === "text")).toBe(true);
      }
      expect(
        existsSync(
          join(
            process.cwd(),
            "apps/web/public/templates-previews",
            `${design.id}.svg`,
          ),
        ),
      ).toBe(true);
    }
    for (const candidate of published) {
      const metadata = candidate.metadata!;
      expect(candidate.licenseEvidence.conflicts).toEqual([]);
      expect(candidate.licenseEvidence.sourceUrl).toBeTruthy();
      expect(candidate.licenseEvidence.sourceField).toBeTruthy();
      expect(candidate.licenseEvidence.verifiedAt).toBe("2026-12-24");
      expect(metadata.originalAuthor).toBeTruthy();
      expect(metadata.originalSourceUrl).toMatch(/^https:\/\//);
      expect(metadata.attribution.text).toContain(metadata.originalAuthor);
      expect(metadata.attribution.requirement).not.toBe(
        "credit-and-share-alike",
      );
      expect(metadata.qualityScore).toBeGreaterThanOrEqual(68);
      expect(metadata.quality.flags).not.toContain("invalid-project");
      expect(metadata.quality.flags).not.toContain("license-conflict");
      expect(metadata.conversionLimitations.length).toBeGreaterThan(0);
      expect(metadata.storedSourcePath).toBeTruthy();
      expect(existsSync(join(process.cwd(), metadata.storedSourcePath!))).toBe(
        true,
      );
    }
    for (const candidate of manifest.candidates) {
      if (["quarantined", "rejected"].includes(candidate.lifecycle))
        expect(candidate.project).toBeUndefined();
    }
    expect(manifest.summary.storage.previewCount).toBe(
      manifest.summary.publishedTemplates,
    );
    expect(manifest.summary.storage.sourceBytes).toBeGreaterThan(1_000_000);
  });
});
