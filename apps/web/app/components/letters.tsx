import { Fragment, type CSSProperties } from "react";

// Keep words intact at line breaks and expose one continuous phrase to readers.
export function Letters({ children }: { children: string }) {
  let index = 0;
  return (
    <span className="letters">
      <span className="sr-only">{children}</span>
      <span aria-hidden="true">
        {children.split(" ").map((word, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            <span className="word">
              {Array.from(word, (letter, j) => (
                <span
                  key={j}
                  style={
                    { "--step": index++ / children.length } as CSSProperties
                  }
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
