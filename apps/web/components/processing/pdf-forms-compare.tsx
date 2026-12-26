"use client";

import { useEffect, useMemo, useState } from "react";
import { LoaderCircle } from "lucide-react";
import type { PickedFile } from "@/components/processing/file-selection";
import type { PdfFormFieldInfo } from "@utilora/pdf-engine";
import { useBrowserPdf } from "@/lib/pdf-browser";
import { PdfPreview } from "@/components/processing/file-preview";
import { formatBytes } from "@/lib/format";

type VisualProps = {
  toolId: string;
  files: PickedFile[];
  inputs: Record<string, unknown>;
  disabled?: boolean;
  onChange: (patch: Record<string, unknown>) => void;
};

type FormValues = Record<string, string | boolean | string[]>;

function initialValues(fields: PdfFormFieldInfo[]): FormValues {
  const values: FormValues = {};
  for (const field of fields) {
    if (field.type === "text")
      values[field.name] = typeof field.value === "string" ? field.value : "";
    else if (field.type === "checkbox")
      values[field.name] = Boolean(field.value);
    else if (field.type === "radio" || field.type === "dropdown")
      values[field.name] =
        typeof field.value === "string"
          ? field.value
          : Array.isArray(field.value)
            ? (field.value[0] ?? "")
            : "";
    else if (field.type === "optionList")
      values[field.name] = Array.isArray(field.value)
        ? field.value
        : typeof field.value === "string" && field.value
          ? [field.value]
          : [];
  }
  return values;
}

export function PdfForms({ files, onChange, disabled }: VisualProps) {
  const file = files[0];
  const [inspection, setInspection] = useState<{
    hasForm: boolean;
    isXfa: boolean;
    fields: PdfFormFieldInfo[];
    signatureFields: number;
    warnings: string[];
  } | null>(null);
  const [values, setValues] = useState<FormValues>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loadedFileId, setLoadedFileId] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setInspection(null);
      setValues({});
      setLoadedFileId(null);
      onChange({ values: "{}" });
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError("");
    setInspection(null);
    import("@utilora/pdf-engine")
      .then((engine) => engine.inspectPdfForm(file.bytes))
      .then((result) => {
        if (cancelled) return;
        const nextValues = initialValues(result.fields);
        setInspection(result);
        setValues(nextValues);
        setLoadedFileId(file.id);
        onChange({ values: JSON.stringify(nextValues) });
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setError(
          cause instanceof Error
            ? cause.message
            : "This PDF's form fields could not be inspected.",
        );
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // State intentionally resets when the selected file or tool changes.
  }, [file?.id]);

  function update(name: string, value: string | boolean | string[]) {
    setValues((current) => {
      const next = { ...current, [name]: value };
      onChange({ values: JSON.stringify(next) });
      return next;
    });
  }

  const missingRequired = useMemo(() => {
    if (!inspection || !inspection.hasForm || inspection.isXfa) return [];
    const missing: string[] = [];
    for (const field of inspection.fields) {
      if (!field.required || field.readOnly || field.type === "button")
        continue;
      const value = values[field.name];
      const empty =
        field.type === "checkbox"
          ? !value
          : Array.isArray(value)
            ? value.length === 0
            : !String(value ?? "").trim();
      if (empty) missing.push(field.name);
    }
    return missing;
  }, [inspection, values]);

  if (!file)
    return (
      <div className="callout">
        <div>
          <strong>Choose a fillable PDF above</strong>
          <p style={{ marginTop: 4 }}>
            Compatible AcroForm text fields, checkboxes, radio groups, dropdowns
            and option lists will appear here automatically.
          </p>
        </div>
      </div>
    );

  return (
    <section className="pdf-forms-panel" aria-label="PDF form filler">
      {loading && (
        <p className="status-line" role="status">
          <LoaderCircle size={14} className="spin" aria-hidden="true" />{" "}
          Detecting form fields locally…
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {inspection && !loading && loadedFileId === file.id && (
        <>
          {!inspection.hasForm && (
            <div className="callout">
              <div>
                <strong>No fillable form fields were found</strong>
                <p style={{ marginTop: 4 }}>
                  This PDF is probably a scanned or flat document with no
                  interactive AcroForm fields. You can still use Edit PDF, Sign
                  PDF or Annotate PDF to add text and marks.
                </p>
              </div>
            </div>
          )}
          {inspection.isXfa && (
            <div className="callout callout-warning" role="alert">
              <div>
                <strong>Dynamic XFA form not supported</strong>
                <p style={{ marginTop: 4 }}>
                  XFA forms are a different interactive technology. ZappyKit
                  supports static AcroForm fields only. Flatten this form in a
                  trusted PDF application or request an AcroForm version.
                </p>
              </div>
            </div>
          )}
          {inspection.hasForm && !inspection.isXfa && (
            <>
              <p className="muted small">
                {inspection.fields.length} field
                {inspection.fields.length === 1 ? "" : "s"} detected. Fields
                marked * are required. Existing values are pre-filled.
                {inspection.signatureFields > 0
                  ? ` ${inspection.signatureFields} signature field(s) detected; cryptographic signing is not supported here.`
                  : ""}
              </p>
              {missingRequired.length > 0 && (
                <div className="callout callout-warning" role="status">
                  <div>
                    <strong>Required fields still empty:</strong>{" "}
                    {missingRequired.join(", ")}
                  </div>
                </div>
              )}
              <div className="pdf-form-grid">
                {inspection.fields.map((field) => {
                  const id = `pdf-form-${field.name.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
                  const commonLabel = (
                    <label className="field-label" htmlFor={id}>
                      {field.name}
                      {field.required && <span aria-label="required"> *</span>}
                      <small>
                        {field.type}
                        {field.readOnly ? " · read-only" : ""}
                      </small>
                    </label>
                  );
                  if (field.type === "button")
                    return (
                      <div className="field" key={field.name}>
                        {commonLabel}
                        <p className="muted small">
                          Push buttons are not fillable.
                        </p>
                      </div>
                    );
                  if (field.type === "checkbox") {
                    return (
                      <label
                        className="pdf-inline-check pdf-form-checkbox"
                        key={field.name}
                      >
                        <input
                          id={id}
                          type="checkbox"
                          checked={Boolean(values[field.name])}
                          disabled={disabled || field.readOnly}
                          onChange={(event) =>
                            update(field.name, event.target.checked)
                          }
                        />
                        <span>
                          {field.name}
                          {field.required && (
                            <span aria-label="required"> *</span>
                          )}
                          {field.readOnly ? " (read-only)" : ""}
                        </span>
                      </label>
                    );
                  }
                  if (field.type === "radio") {
                    return (
                      <fieldset
                        className="field pdf-form-fieldset"
                        key={field.name}
                      >
                        <legend className="field-label">
                          {field.name}
                          {field.required && (
                            <span aria-label="required"> *</span>
                          )}
                        </legend>
                        <div className="pdf-form-options">
                          {(field.options ?? []).map((option) => (
                            <label key={option} className="pdf-inline-check">
                              <input
                                type="radio"
                                name={`${id}-${option}`}
                                checked={
                                  String(values[field.name] ?? "") === option
                                }
                                disabled={disabled || field.readOnly}
                                onChange={() => update(field.name, option)}
                              />
                              <span>{option}</span>
                            </label>
                          ))}
                          {(!field.options || field.options.length === 0) && (
                            <span className="muted small">
                              No options detected.
                            </span>
                          )}
                        </div>
                      </fieldset>
                    );
                  }
                  if (field.type === "dropdown") {
                    return (
                      <div className="field" key={field.name}>
                        {commonLabel}
                        <select
                          id={id}
                          value={String(values[field.name] ?? "")}
                          disabled={disabled || field.readOnly}
                          onChange={(event) =>
                            update(field.name, event.target.value)
                          }
                        >
                          <option value="">— Not selected —</option>
                          {(field.options ?? []).map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  }
                  if (field.type === "optionList") {
                    const selectedValues = Array.isArray(values[field.name])
                      ? (values[field.name] as string[])
                      : [];
                    return (
                      <div className="field" key={field.name}>
                        {commonLabel}
                        <select
                          id={id}
                          multiple
                          size={Math.min(
                            5,
                            Math.max(2, (field.options ?? []).length),
                          )}
                          value={selectedValues}
                          disabled={disabled || field.readOnly}
                          onChange={(event) =>
                            update(
                              field.name,
                              Array.from(event.target.selectedOptions).map(
                                (option) => option.value,
                              ),
                            )
                          }
                        >
                          {(field.options ?? []).map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                        <span className="field-hint">
                          Hold Ctrl/Cmd or Shift to select multiple options.
                        </span>
                      </div>
                    );
                  }
                  return (
                    <div className="field" key={field.name}>
                      {commonLabel}
                      <input
                        id={id}
                        type="text"
                        value={String(values[field.name] ?? "")}
                        maxLength={field.maxLength}
                        disabled={disabled || field.readOnly}
                        onChange={(event) =>
                          update(field.name, event.target.value)
                        }
                        autoComplete="off"
                      />
                      {field.maxLength && (
                        <span className="field-hint">
                          Maximum {field.maxLength} characters.
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

export function PdfCompare({ files }: VisualProps) {
  const first = files[0];
  const second = files[1];
  const docA = useBrowserPdf(first?.bytes ?? null, first?.id);
  const docB = useBrowserPdf(second?.bytes ?? null, second?.id);
  if (!first)
    return (
      <div className="callout">
        <div>
          <strong>Add two PDFs to compare</strong>
          <p style={{ marginTop: 4 }}>
            Choose the original document (A) first and the revised document (B)
            second. Both previews appear side by side below.
          </p>
        </div>
      </div>
    );
  return (
    <section
      className="pdf-compare-preview"
      aria-label="Side-by-side PDF previews"
    >
      <div className="pdf-compare-grid">
        <div className="pdf-compare-panel">
          <div className="pdf-compare-head">
            <div>
              <strong>Document A · Original</strong>
              <span className="muted small">
                {first.name} · {formatBytes(first.size)}
                {docA.pageCount
                  ? ` · ${docA.pageCount} page${docA.pageCount === 1 ? "" : "s"}`
                  : ""}
              </span>
            </div>
          </div>
          {docA.error ? (
            <p className="form-error" role="alert">
              {docA.error}
            </p>
          ) : docA.loading ? (
            <p className="status-line" role="status">
              <LoaderCircle size={14} className="spin" aria-hidden="true" />{" "}
              Loading preview…
            </p>
          ) : (
            <PdfPreview
              bytes={first.bytes}
              name={first.name}
              pageCount={Math.max(1, docA.pageCount)}
              initialPage={1}
            />
          )}
        </div>
        <div className="pdf-compare-panel">
          {second ? (
            <>
              <div className="pdf-compare-head">
                <div>
                  <strong>Document B · Revision</strong>
                  <span className="muted small">
                    {second.name} · {formatBytes(second.size)}
                    {docB.pageCount
                      ? ` · ${docB.pageCount} page${docB.pageCount === 1 ? "" : "s"}`
                      : ""}
                  </span>
                </div>
              </div>
              {docB.error ? (
                <p className="form-error" role="alert">
                  {docB.error}
                </p>
              ) : docB.loading ? (
                <p className="status-line" role="status">
                  <LoaderCircle size={14} className="spin" aria-hidden="true" />{" "}
                  Loading preview…
                </p>
              ) : (
                <PdfPreview
                  bytes={second.bytes}
                  name={second.name}
                  pageCount={Math.max(1, docB.pageCount)}
                  initialPage={1}
                />
              )}
            </>
          ) : (
            <div className="pdf-stage-empty">
              <p>
                Add a second PDF above to preview document B side by side with
                document A. Comparison needs exactly two PDFs.
              </p>
            </div>
          )}
        </div>
      </div>
      <p className="muted small">
        Previews use your browser's built-in PDF viewer. After you select
        Compare PDFs, the downloaded ZIP contains a text report, JSON summary
        and highlighted diff images for changed pages.
      </p>
    </section>
  );
}
