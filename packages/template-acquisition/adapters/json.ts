import { parseProject } from "@utilora/text-engine/templates";
import { renderFlow, type FlowBlock } from "./flow.ts";
import {
  baseImportResult,
  projectFeatures,
  type AdapterInput,
  type ImportAdapter,
} from "./common.ts";

type RecordLike = Record<string, unknown>;

function object(value: unknown): RecordLike | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as RecordLike)
    : undefined;
}

function list(value: unknown): RecordLike[] {
  return Array.isArray(value)
    ? value.map(object).filter((item): item is RecordLike => Boolean(item))
    : [];
}

function text(value: unknown, max = 1500): string {
  return typeof value === "string"
    ? value.replace(/\s+/g, " ").trim().slice(0, max)
    : typeof value === "number"
      ? String(value)
      : "";
}

function dateRange(start: unknown, end: unknown): string {
  const s = text(start, 40);
  const e = text(end, 40) || (s ? "Present" : "");
  return s && e ? `${s} – ${e}` : s || e;
}

function safeJsonParse(raw: string): unknown {
  if (raw.length > 2_000_000)
    throw new Error("JSON document exceeds the 2 MB limit.");
  if (/__proto__|constructor\s*"|"\s*prototype\s*"/.test(raw))
    throw new Error("JSON document contains unsafe keys.");
  return JSON.parse(raw);
}

function buildResumeBlocks(resume: RecordLike): FlowBlock[] {
  const blocks: FlowBlock[] = [];
  const basics = object(resume.basics) ?? {};
  const name = text(basics.name, 120) || "Resume";
  const label = text(basics.label, 160);
  const location = object(basics.location);
  const locationLine = location
    ? [
        text(location.address, 100),
        text(location.city, 80),
        text(location.region, 80),
        text(location.postalCode, 40),
        text(location.countryCode, 20),
      ]
        .filter(Boolean)
        .join(", ")
    : "";
  const profiles = Array.isArray(basics.profiles)
    ? basics.profiles
        .map(object)
        .filter((p): p is RecordLike => Boolean(p))
        .map((p) => {
          const network = text(p.network, 40);
          const user = text(p.username, 80);
          const url = text(p.url, 200);
          return [network, user, url].filter(Boolean).join(": ");
        })
        .filter(Boolean)
    : [];
  const contact = [
    text(basics.email, 120),
    text(basics.phone, 60),
    text(basics.url, 200),
    locationLine,
    ...profiles,
  ]
    .filter(Boolean)
    .join("  ·  ");
  blocks.push({ type: "title", text: name, subtitle: label || undefined });
  if (contact) blocks.push({ type: "contact", text: contact });
  const summary = text(basics.summary, 2000);
  if (summary) blocks.push({ type: "paragraph", text: summary });

  const section = (
    heading: string,
    entries: {
      heading: string;
      sub?: string;
      meta?: string;
      body?: string;
      bullets?: string[];
    }[],
  ) => {
    if (!entries.length) return;
    blocks.push({ type: "heading", text: heading, level: 1 });
    for (const entry of entries) {
      const line = [entry.heading, entry.sub].filter(Boolean).join(" — ");
      const meta = entry.meta ? `  (${entry.meta})` : "";
      if (line || meta)
        blocks.push({ type: "paragraph", text: `${line}${meta}`.trim() });
      if (entry.body)
        blocks.push({ type: "paragraph", text: entry.body, muted: true });
      if (entry.bullets?.length)
        blocks.push({ type: "list", items: entry.bullets });
    }
  };

  section(
    "Experience",
    list(resume.work).map((work) => ({
      heading: text(work.position, 120) || text(work.name, 120),
      sub: text(work.name, 120),
      meta: dateRange(work.startDate, work.endDate),
      body: text(work.summary, 1200) || undefined,
      bullets: Array.isArray(work.highlights)
        ? work.highlights.map((h) => text(h, 400)).filter(Boolean)
        : undefined,
    })),
  );
  section(
    "Projects",
    list(resume.projects).map((project) => ({
      heading: text(project.name, 120),
      sub: [
        Array.isArray(project.roles) ? text(project.roles[0], 100) : "",
        text(project.url, 200),
      ]
        .filter(Boolean)
        .join(" · "),
      meta: dateRange(project.startDate, project.endDate),
      body: text(project.description, 1000) || undefined,
      bullets: [
        ...(Array.isArray(project.highlights)
          ? project.highlights.map((h) => text(h, 400)).filter(Boolean)
          : []),
        ...(Array.isArray(project.keywords) && project.keywords.length
          ? [
              project.keywords
                .map((k) => text(k, 40))
                .filter(Boolean)
                .join(", "),
            ]
          : []),
      ],
    })),
  );
  section(
    "Education",
    list(resume.education).map((education) => ({
      heading: [text(education.studyType, 100), text(education.area, 100)]
        .filter(Boolean)
        .join(", "),
      sub: text(education.institution, 140),
      meta: [
        dateRange(education.startDate, education.endDate),
        text(education.score, 40),
      ]
        .filter(Boolean)
        .join(" · "),
      bullets: Array.isArray(education.courses)
        ? education.courses.map((course) => text(course, 160)).filter(Boolean)
        : undefined,
    })),
  );
  section(
    "Skills",
    list(resume.skills).map((skill) => ({
      heading: text(skill.name, 100),
      sub: text(skill.level, 60),
      body: Array.isArray(skill.keywords)
        ? skill.keywords
            .map((k) => text(k, 50))
            .filter(Boolean)
            .join(" · ")
        : undefined,
    })),
  );
  section(
    "Certificates",
    list(resume.certificates).map((cert) => ({
      heading: text(cert.name, 140),
      sub: text(cert.issuer, 120),
      meta: text(cert.date, 40),
      body: text(cert.url, 200) || undefined,
    })),
  );
  section(
    "Awards",
    list(resume.awards).map((award) => ({
      heading: text(award.title, 160),
      sub: text(award.awarder, 120),
      meta: text(award.date, 40),
      body: text(award.summary, 600) || undefined,
    })),
  );
  section(
    "Publications",
    list(resume.publications).map((pub) => ({
      heading: text(pub.name, 180),
      sub: text(pub.publisher, 120),
      meta: text(pub.releaseDate, 40),
      body: text(pub.summary, 600) || text(pub.url, 240) || undefined,
    })),
  );
  section(
    "Volunteer",
    list(resume.volunteer).map((vol) => ({
      heading: [text(vol.position, 120), text(vol.organization, 120)]
        .filter(Boolean)
        .join(" — "),
      meta: dateRange(vol.startDate, vol.endDate),
      body: text(vol.summary, 800) || undefined,
      bullets: Array.isArray(vol.highlights)
        ? vol.highlights.map((h) => text(h, 400)).filter(Boolean)
        : undefined,
    })),
  );
  section(
    "Languages",
    list(resume.languages).map((lang) => ({
      heading: text(lang.language, 100),
      sub: text(lang.fluency, 80),
    })),
  );
  section(
    "Interests",
    list(resume.interests).map((interest) => ({
      heading: text(interest.name, 100),
      body: Array.isArray(interest.keywords)
        ? interest.keywords
            .map((k) => text(k, 60))
            .filter(Boolean)
            .join(" · ")
        : undefined,
    })),
  );
  return blocks;
}

export const jsonResumeAdapter: ImportAdapter = {
  id: "json",
  formats: ["json"],
  convert(input: AdapterInput) {
    const raw = new TextDecoder("utf-8", { fatal: false }).decode(input.bytes);
    let parsed: unknown;
    try {
      parsed = safeJsonParse(raw);
    } catch (error) {
      throw new Error(
        `Invalid JSON template: ${error instanceof Error ? error.message : "parse error"}`,
      );
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      throw new Error("JSON template must be an object.");
    const root = parsed as RecordLike;
    // Direct Utilora project re-import (still validated by the shared parser).
    if (
      root.version === 1 &&
      Array.isArray(root.pages) &&
      typeof root.width === "number"
    ) {
      const candidate = { ...root, id: input.id };
      const project = parseProject(JSON.stringify(candidate), input.id);
      return baseImportResult(
        input,
        project,
        projectFeatures(project),
        [
          "Imported from a Utilora project JSON document.",
          "The project was validated by the shared v1 schema; external references are rejected.",
        ],
        [],
        {
          title:
            typeof root.title === "string"
              ? root.title.slice(0, 120)
              : input.title,
          pages: project.pages.length,
          embeddedImages: 0,
          omittedImages: 0,
        },
      );
    }
    if (!root.basics || typeof root.basics !== "object")
      throw new Error(
        "JSON document is neither a Utilora project nor a JSON Resume document (missing basics).",
      );
    const blocks = buildResumeBlocks(root);
    if (blocks.length < 2)
      throw new Error("JSON Resume document does not contain enough content.");
    const meta = object(root.meta) ?? {};
    const accent =
      typeof meta.accent === "string" && /^#[0-9a-f]{6}$/i.test(meta.accent)
        ? meta.accent
        : "#181818";
    const project = renderFlow(input.id, blocks, { accent });
    const notices: string[] = [];
    if (typeof meta.license === "string" && meta.license)
      notices.push(`JSON Resume meta.license: ${meta.license.slice(0, 120)}`);
    return baseImportResult(
      input,
      project,
      projectFeatures(project),
      [
        "JSON Resume content is reconstructed into a clean editable Utilora resume layout.",
        "Theme CSS, icons, columns and custom visual styling from a JSON Resume theme are not reproduced.",
      ],
      [],
      {
        title: text(object(root.basics)?.name, 120) || input.title,
        author: undefined,
        licenseNotices: notices,
        language: text(meta.language, 20) || "en",
        pages: project.pages.length,
        embeddedImages: 0,
        omittedImages: 0,
      },
    );
  },
};
