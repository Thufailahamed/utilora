"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { PdfFormFieldInfo } from "@utilora/pdf-engine";
import type { PickedFile } from "@/components/processing/file-selection";
import type { CanvasProps } from "./board";
import { Stage } from "./stage";

type Answer = string | boolean | string[];

type Widget = {
  key: string;
  name: string;
  rect: [number, number, number, number];
  /** The option a radio button stands for. */
  option?: string;
};

function firstAnswer(field: PdfFormFieldInfo): Answer {
  const { value } = field;
  if (field.type === "checkbox") return Boolean(value);
  if (field.type === "optionList")
    return Array.isArray(value) ? value : value ? [String(value)] : [];
  return Array.isArray(value) ? (value[0] ?? "") : String(value ?? "");
}

const fillable = (field: PdfFormFieldInfo) =>
  field.type !== "button" && field.type !== "signature";

const nice = (name: string) => {
  const last = name.split(".").at(-1)!;
  const words = last
    .replace(/[_-]+/g, " ")
    .replace(/\[\d+\]/g, "")
    .trim();
  return words ? words[0]!.toUpperCase() + words.slice(1) : name;
};

/** Answer a form on the page itself, or in the list beside it. */
export function Form({
  docs,
  file,
  disabled,
  set,
  side,
}: CanvasProps & { file: PickedFile; side: HTMLElement | null }) {
  const doc = docs[0]!;
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<{
    fields: PdfFormFieldInfo[];
    xfa: boolean;
    problem?: string;
  } | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [widgets, setWidgets] = useState<Widget[]>([]);

  useEffect(() => {
    let gone = false;
    import("@utilora/pdf-engine")
      .then(({ inspectPdfForm }) => inspectPdfForm(file.bytes))
      .then((found) => {
        if (gone) return;
        const fields = found.fields.filter(fillable);
        setForm({ fields, xfa: found.isXfa });
        set({ fieldCount: found.isXfa ? 0 : fields.length });
      })
      .catch((error: unknown) => {
        if (gone) return;
        set({ fieldCount: 0 });
        setForm({
          fields: [],
          xfa: false,
          problem:
            error instanceof Error
              ? error.message
              : "The form fields could not be read.",
        });
      });
    return () => {
      gone = true;
    };
  }, [file]);

  useEffect(() => {
    let gone = false;
    setWidgets([]);
    void (async () => {
      const loaded = await doc.open!.pdf.getPage(page);
      const view = loaded.getViewport({ scale: 1 });
      const found = await loaded.getAnnotations();
      if (gone) return;
      setWidgets(
        found
          .filter((item) => item.subtype === "Widget" && item.fieldName)
          .map((item) => {
            const [left, bottom, right, top] = item.rect as number[];
            const [a, b] = view.convertToViewportPoint(left!, bottom!);
            const [c, d] = view.convertToViewportPoint(right!, top!);
            return {
              key: String(item.id),
              name: String(item.fieldName),
              option: item.radioButton ? String(item.buttonValue) : undefined,
              rect: [
                Math.min(a, c),
                Math.min(b, d),
                Math.abs(c - a),
                Math.abs(d - b),
              ],
            };
          }),
      );
    })().catch(() => {});
    return () => {
      gone = true;
    };
  }, [doc.open, page]);

  const byName = useMemo(
    () => new Map(form?.fields.map((field) => [field.name, field])),
    [form],
  );
  const answerOf = (field: PdfFormFieldInfo) =>
    answers[field.name] ?? firstAnswer(field);
  // Only what changed goes to the tool, so odd stored values stay untouched.
  const write = (field: PdfFormFieldInfo, value: Answer) => {
    const next = { ...answers, [field.name]: value };
    setAnswers(next);
    set({ values: JSON.stringify(next) });
  };
  const missing =
    form?.fields.filter((field) => {
      if (!field.required || field.readOnly) return false;
      const value = answerOf(field);
      return Array.isArray(value)
        ? !value.length
        : typeof value === "string"
          ? !value.trim()
          : !value;
    }) ?? [];

  const control = (field: PdfFormFieldInfo, id: string, onPage: boolean) => {
    const value = answerOf(field);
    const shared = {
      id,
      disabled: disabled || field.readOnly,
      "aria-label": onPage ? `${nice(field.name)}, on the page` : undefined,
      "aria-required": field.required || undefined,
    };
    if (field.type === "dropdown" || field.type === "optionList") {
      const many = field.type === "optionList";
      return (
        <select
          {...shared}
          multiple={many}
          size={many && !onPage ? 4 : undefined}
          value={many ? (value as string[]) : String(value)}
          onChange={(event) =>
            write(
              field,
              many
                ? Array.from(event.target.selectedOptions, (item) => item.value)
                : event.target.value,
            )
          }
        >
          {!many && <option value="">Choose</option>}
          {field.options?.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      );
    }
    if (field.type === "checkbox")
      return (
        <input
          {...shared}
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => write(field, event.target.checked)}
        />
      );
    return (
      <input
        {...shared}
        type="text"
        autoComplete="off"
        maxLength={field.maxLength || undefined}
        value={String(value)}
        onChange={(event) => write(field, event.target.value)}
      />
    );
  };

  return (
    <>
      <Stage doc={doc} page={page} onPage={setPage} label="Form page">
        {({ scale }) =>
          widgets.map(({ key, name, rect, option }) => {
            const field = byName.get(name);
            if (!field) return null;
            const [left, top, width, height] = rect.map(
              (value) => value * scale,
            ) as Widget["rect"];
            return (
              <span
                key={key}
                className="pt-widget"
                data-type={field.type}
                style={{
                  left,
                  top,
                  width,
                  height,
                  fontSize: Math.min(height * 0.62, 14 * scale),
                }}
              >
                {field.type === "radio" ? (
                  <input
                    type="radio"
                    name={`page-${name}`}
                    aria-label={`${nice(name)}: ${option}, on the page`}
                    disabled={disabled || field.readOnly}
                    checked={answerOf(field) === option}
                    onChange={() => option && write(field, option)}
                  />
                ) : (
                  control(field, `page-${key}`, true)
                )}
              </span>
            );
          })
        }
      </Stage>
      {side &&
        createPortal(
          <section className="pt-group">
            <h2>Answers</h2>
            {!form ? (
              <p className="pt-help" role="status">
                Looking for form fields
              </p>
            ) : form.problem ? (
              <p className="pt-error" role="alert">
                {form.problem}
              </p>
            ) : form.xfa ? (
              <p className="pt-help">
                This is an XFA form, which works differently and cannot be
                filled in here. Ask for a standard PDF version.
              </p>
            ) : !form.fields.length ? (
              <p className="pt-help">
                This PDF has no form fields. Use Edit PDF to type on the page,
                or Sign PDF to add a signature.
              </p>
            ) : (
              <>
                {missing.length > 0 && (
                  <p className="pt-help" role="status">
                    Still empty: {missing.map((f) => nice(f.name)).join(", ")}
                  </p>
                )}
                <div className="pt-fields">
                  {form.fields.map((field, index) => {
                    const id = `form-${index}`;
                    const label = (
                      <>
                        {nice(field.name)}
                        {field.required && <span> (required)</span>}
                        {field.readOnly && <span> (locked)</span>}
                      </>
                    );
                    if (field.type === "checkbox")
                      return (
                        <label className="pt-check" key={field.name}>
                          {control(field, id, false)}
                          <span>{label}</span>
                        </label>
                      );
                    if (field.type === "radio")
                      return (
                        <fieldset className="pt-field" key={field.name}>
                          <legend>{label}</legend>
                          {field.options?.map((option) => (
                            <label className="pt-check" key={option}>
                              <input
                                type="radio"
                                name={id}
                                disabled={disabled || field.readOnly}
                                checked={answerOf(field) === option}
                                onChange={() => write(field, option)}
                              />
                              <span>{option}</span>
                            </label>
                          ))}
                        </fieldset>
                      );
                    return (
                      <div className="pt-field" key={field.name}>
                        <label htmlFor={id}>{label}</label>
                        {control(field, id, false)}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>,
          side,
        )}
    </>
  );
}
