import type { ReactNode } from "react";

const TEETH = [0, 60, 120, 180, 240, 300];

/** A cassette drawn in CSS. The label on it is whatever is passed in. */
export function Cassette({ children }: { children: ReactNode }) {
  return (
    <span className="au-shell">
      <span className="au-label">{children}</span>
      <span className="au-window" aria-hidden="true">
        {[0, 1].map((side) => (
          <svg key={side} viewBox="-50 -50 100 100">
            <circle r={side ? 30 : 47} className="au-pack" />
            <g className="au-reel">
              <circle r="21" />
              {TEETH.map((angle) => (
                <rect
                  key={angle}
                  x="-3"
                  y="-19"
                  width="6"
                  height="9"
                  rx="1.5"
                  transform={`rotate(${angle})`}
                />
              ))}
            </g>
          </svg>
        ))}
      </span>
      <span className="au-foot" aria-hidden="true" />
    </span>
  );
}
