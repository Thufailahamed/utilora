"use client";

import {
  Fragment,
  useEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { pressLetters } from "./motion";
import "./weight-text.css";

/** One line of text whose letters thicken under the pointer. */
export function WeightText({
  children,
  rest = 560,
  peak = 900,
}: {
  children: string;
  rest?: number;
  peak?: number;
}): ReactNode {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => pressLetters(ref.current!, rest, peak), [rest, peak]);
  let order = 0;
  return (
    <span ref={ref} className="wt" style={{ "--rest": rest } as CSSProperties}>
      <span className="sr-only">{children}</span>
      <span aria-hidden="true">
        {children.split(" ").map((word, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            <span className="wt-word">
              {Array.from(word, (letter, j) => (
                <span
                  key={j}
                  data-letter
                  style={{ "--n": order++ } as CSSProperties}
                >
                  {letter}
                </span>
              ))}
            </span>
          </Fragment>
        ))}
      </span>
    </span>
  );
}
