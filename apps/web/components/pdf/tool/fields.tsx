"use client";

import { useEffect, useId, useState } from "react";
import { ChevronDown, Eye, EyeOff, ImagePlus } from "lucide-react";
import type { Control, FieldGroup, FieldSpec, Values } from "@/lib/pdf-fields";
import { readImage } from "@/lib/pdf-image";

type FieldProps = {
  spec: FieldSpec;
  value: unknown;
  disabled?: boolean;
  error?: string;
  onChange: (value: unknown) => void;
};

/** A number field that lets people clear it while typing. */
function NumberInput({
  id,
  value,
  control,
  disabled,
  describedBy,
  label,
  onChange,
}: {
  id?: string;
  value: number;
  control: Extract<Control, { type: "range" | "number" }>;
  disabled?: boolean;
  describedBy?: string;
  label?: string;
  onChange: (value: number) => void;
}) {
  const scale = control.scale ?? 1;
  const shown = Number.isFinite(value)
    ? String(Math.round(value * scale * 100) / 100)
    : "";
  const [text, setText] = useState(shown);
  useEffect(() => {
    if (Number(text) !== Number(shown)) setText(shown);
    // Only follow outside changes, never fight the person typing.
  }, [shown]);
  const commit = (raw: string) => {
    const next = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(next)) return setText(shown);
    const clamped = Math.min(control.max, Math.max(control.min, next / scale));
    setText(String(Math.round(clamped * scale * 100) / 100));
    onChange(clamped);
  };
  return (
    <span className="pt-number">
      <input
        id={id}
        type="text"
        inputMode={control.min < 0 ? "text" : "decimal"}
        value={text}
        disabled={disabled}
        aria-label={label}
        aria-describedby={describedBy}
        onChange={(event) => {
          setText(event.target.value);
          const next = Number(event.target.value) / scale;
          if (
            event.target.value.trim() &&
            next >= control.min &&
            next <= control.max
          )
            onChange(next);
        }}
        onBlur={(event) => commit(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          event.preventDefault();
          const by = (control.step ?? 1) * (event.shiftKey ? 10 : 1);
          commit(
            String((value + (event.key === "ArrowUp" ? by : -by)) * scale),
          );
        }}
      />
      {control.unit && <span aria-hidden="true">{control.unit}</span>}
    </span>
  );
}

function ImageInput({
  id,
  value,
  disabled,
  onChange,
}: {
  id: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const [problem, setProblem] = useState("");
  return (
    <>
      <label className="pt-image" data-filled={value ? "" : undefined}>
        {value ? <img src={value} alt="" /> : <ImagePlus aria-hidden="true" />}
        <span>{value ? "Choose another image" : "Choose an image"}</span>
        <input
          id={id}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={disabled}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            try {
              onChange((await readImage(file, 1600)).dataUrl);
              setProblem("");
            } catch (error) {
              setProblem(
                error instanceof Error ? error.message : "Could not read it.",
              );
            }
          }}
        />
      </label>
      {problem && (
        <span className="pt-error" role="alert">
          {problem}
        </span>
      )}
    </>
  );
}

export function Field({ spec, value, disabled, error, onChange }: FieldProps) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const { control, label, hint } = spec;
  const note = `${id}-note`;
  const describedBy = hint || error ? note : undefined;
  const text = value === undefined || value === null ? "" : String(value);
  const below = (hint || error) && (
    <small id={note} className={error ? "pt-error" : undefined}>
      {error ?? hint}
    </small>
  );

  if (control.type === "switch")
    return (
      <label className="pt-switch">
        <span>
          {label}
          {below}
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={text === "yes"}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked ? "yes" : "no")}
        />
      </label>
    );

  if (control.type === "segments" || control.type === "cards")
    return (
      <fieldset className="pt-field" aria-describedby={describedBy}>
        <legend>{label}</legend>
        <div className={control.type === "cards" ? "pt-cards" : "pt-segments"}>
          {control.options.map(([option, name, about]) => (
            <label key={option}>
              <input
                type="radio"
                name={id}
                value={option}
                checked={text === option}
                disabled={disabled}
                onChange={() => onChange(option)}
              />
              <span>
                {name}
                {about && <small>{about}</small>}
              </span>
            </label>
          ))}
        </div>
        {below}
      </fieldset>
    );

  if (control.type === "position")
    return (
      <fieldset className="pt-field" aria-describedby={describedBy}>
        <legend>{label}</legend>
        <div className="pt-place">
          <div className="pt-nine">
            {control.grid.map((option) => (
              <label key={option}>
                <input
                  type="radio"
                  name={id}
                  aria-label={option.replaceAll("-", " ")}
                  checked={text === option}
                  disabled={disabled}
                  onChange={() => onChange(option)}
                />
              </label>
            ))}
          </div>
          {control.tile && (
            <label className="pt-tile">
              <input
                type="radio"
                name={id}
                checked={text === control.tile}
                disabled={disabled}
                onChange={() => onChange(control.tile)}
              />
              <span>Repeat across the page</span>
            </label>
          )}
        </div>
        {below}
      </fieldset>
    );

  if (control.type === "range")
    return (
      <div className="pt-field pt-range">
        <label htmlFor={id}>{label}</label>
        <NumberInput
          control={control}
          value={Number(value)}
          disabled={disabled}
          label={`${label}, exact value`}
          onChange={onChange}
        />
        <input
          id={id}
          type="range"
          min={control.min}
          max={control.max}
          step={control.step ?? 1}
          value={Number(value)}
          disabled={disabled}
          aria-describedby={describedBy}
          aria-valuetext={`${Math.round(Number(value) * (control.scale ?? 1) * 100) / 100} ${control.unit ?? ""}`}
          style={
            {
              "--at": `${((Number(value) - control.min) / (control.max - control.min)) * 100}%`,
            } as React.CSSProperties
          }
          onChange={(event) => onChange(Number(event.target.value))}
        />
        {below}
      </div>
    );

  return (
    <div
      className="pt-field"
      data-inline={
        control.type === "number" || control.type === "color" ? "" : undefined
      }
    >
      <label htmlFor={id}>{label}</label>
      {control.type === "number" ? (
        <NumberInput
          id={id}
          control={control}
          value={Number(value)}
          disabled={disabled}
          describedBy={describedBy}
          onChange={onChange}
        />
      ) : control.type === "select" ? (
        <span className="pt-select">
          <select
            id={id}
            value={text}
            disabled={disabled}
            aria-describedby={describedBy}
            onChange={(event) => onChange(event.target.value)}
          >
            {control.options.map(([option, name]) => (
              <option key={option} value={option}>
                {name}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" />
        </span>
      ) : control.type === "color" ? (
        <span className="pt-color">
          <span aria-hidden="true">{text.toUpperCase()}</span>
          <input
            id={id}
            type="color"
            value={text || "#000000"}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
          />
        </span>
      ) : control.type === "password" ? (
        <span className="pt-secret">
          <input
            id={id}
            type={shown ? "text" : "password"}
            value={text}
            maxLength={128}
            autoComplete="off"
            spellCheck={false}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            onChange={(event) => onChange(event.target.value)}
          />
          <button
            type="button"
            onClick={() => setShown(!shown)}
            aria-label={shown ? "Hide password" : "Show password"}
          >
            {shown ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </button>
        </span>
      ) : control.type === "image" ? (
        <ImageInput
          id={id}
          value={text}
          disabled={disabled}
          onChange={onChange}
        />
      ) : (
        <input
          id={id}
          type={control.type === "date" ? "datetime-local" : "text"}
          value={text}
          maxLength={control.type === "text" ? control.max : 300}
          placeholder={
            control.type === "text" ? control.placeholder : undefined
          }
          autoComplete="off"
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {below}
    </div>
  );
}

export function FieldGroups({
  groups,
  values,
  errors,
  disabled,
  onChange,
}: {
  groups: FieldGroup[];
  values: Values;
  errors: Record<string, string>;
  disabled?: boolean;
  onChange: (key: string, value: unknown) => void;
}) {
  return groups.map((group, index) => {
    const fields = group.fields.filter((field) => field.show?.(values) ?? true);
    if (!fields.length) return null;
    const list = (
      <div className="pt-fields">
        {fields.map((spec) => (
          <Field
            key={spec.key}
            spec={spec}
            value={values[spec.key]}
            error={errors[spec.key]}
            disabled={disabled}
            onChange={(value) => onChange(spec.key, value)}
          />
        ))}
      </div>
    );
    if (group.more)
      return (
        <details className="pt-group" key={index}>
          <summary>
            {group.title}
            <ChevronDown aria-hidden="true" />
          </summary>
          {list}
        </details>
      );
    // A lone radio group names itself; do not say it twice.
    const named = fields[0]!.label !== group.title;
    return (
      <section className="pt-group" key={index}>
        {group.title && named && <h2>{group.title}</h2>}
        {list}
      </section>
    );
  });
}
