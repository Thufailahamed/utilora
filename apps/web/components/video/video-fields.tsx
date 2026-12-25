"use client";

import { useId, type CSSProperties, type ReactNode } from "react";

export function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly (readonly [value: T, label: ReactNode])[];
  value: T;
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <fieldset className="im-field">
      <legend>{label}</legend>
      <div className="im-choices">
        {options.map(([option, text]) => (
          <label key={option}>
            <input
              type="radio"
              name={id}
              checked={option === value}
              onChange={() => onChange(option)}
            />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Range({
  label,
  text,
  min,
  max,
  step = 1,
  value,
  onChange,
}: {
  label: string;
  /** What the value means, shown next to the label. */
  text: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const fill = ((value - min) / Math.max(0.0001, max - min)) * 100;
  return (
    <div className="im-field">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{text}</output>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={text}
        style={{ "--fill": `${fill}%` } as CSSProperties}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      />
    </div>
  );
}
