/** Shared capability factory and artifact helpers. */
import { artifact, slugify } from "../core.ts";
import type {
  GeneratorArtifact,
  GeneratorCapability,
  GeneratorGroupId,
} from "../types.ts";

export type CapabilityDraft = Omit<GeneratorCapability, "group" | "toolId">;

export function capabilityFactory(group: GeneratorGroupId, toolId: string) {
  return (draft: CapabilityDraft): GeneratorCapability => ({
    ...draft,
    group,
    toolId,
  });
}

export function svgArtifact(name: string, svg: string): GeneratorArtifact {
  return artifact(`${slugify(name) || "visual"}.svg`, "image/svg+xml", "svg", {
    text: svg,
  });
}

export function pngArtifact(name: string, base64: string): GeneratorArtifact {
  return artifact(`${slugify(name) || "visual"}.png`, "image/png", "png", {
    base64,
  });
}

export function htmlArtifact(name: string, html: string): GeneratorArtifact {
  return artifact(`${slugify(name) || "document"}.html`, "text/html", "html", {
    text: html,
  });
}

export function textArtifact(
  name: string,
  text: string,
  extension = "txt",
  mime = "text/plain",
): GeneratorArtifact {
  return artifact(
    `${slugify(name) || "output"}.${extension}`,
    mime,
    extension,
    { text },
  );
}

export function jsonArtifact(name: string, value: unknown): GeneratorArtifact {
  return artifact(
    `${slugify(name) || "data"}.json`,
    "application/json",
    "json",
    {
      text: JSON.stringify(value, null, 2),
    },
  );
}
