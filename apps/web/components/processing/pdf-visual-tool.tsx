"use client";

import type { PickedFile } from "@/components/processing/file-selection";
import type { ToolVisual } from "@/lib/tool-ui";
import { PdfOrganizer } from "@/components/processing/pdf-organizer";
import {
  PdfAnnotate,
  PdfEditor,
  PdfRedact,
  PdfSign,
  PdfWatermark,
} from "@/components/processing/pdf-overlay-tools";
import {
  PdfCompare,
  PdfForms,
} from "@/components/processing/pdf-forms-compare";

export function PdfVisualTool({
  visual,
  toolId,
  files,
  inputs,
  disabled,
  onChange,
}: {
  visual: ToolVisual;
  toolId: string;
  files: PickedFile[];
  inputs: Record<string, unknown>;
  disabled?: boolean;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const props = { toolId, files, inputs, disabled, onChange };
  switch (visual) {
    case "pdf-organizer":
      return <PdfOrganizer {...props} />;
    case "pdf-editor":
      return <PdfEditor {...props} />;
    case "pdf-annotate":
      return <PdfAnnotate {...props} />;
    case "pdf-sign":
      return <PdfSign {...props} />;
    case "pdf-redact":
      return <PdfRedact {...props} />;
    case "pdf-forms":
      return <PdfForms {...props} />;
    case "pdf-compare":
      return <PdfCompare {...props} />;
    case "pdf-watermark":
      return <PdfWatermark {...props} />;
    default:
      return null;
  }
}
