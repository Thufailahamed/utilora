import { Fragment } from "react";

/** Splits text into letters for the pointer scramble; readers get one phrase. */
export function ScrambleText({ children }: { children: string }) {
  return (
    <span data-scramble key={children}>
      <span className="sr-only">{children}</span>
      <span aria-hidden="true">
        {children.split(" ").map((word, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            <span className="hm-word">
              {Array.from(word, (letter, j) => (
                <span className="hm-ch" key={j}>
                  <span>{letter}</span>
                </span>
              ))}
            </span>
          </Fragment>
        ))}
      </span>
    </span>
  );
}
