import {
  VERDICT_TEXT,
  type NeedLine,
  type Status,
  type Verdict,
} from "@utilora/tech-engine";
import { StatusMark } from "./build-report";

export const TONE: Record<Verdict, Status> = {
  meets: "ok",
  below: "no",
  close: "conditions",
  unknown: "unknown",
};
export function NeedTable({ lines }: { lines: NeedLine[] }) {
  return (
    <div
      className="tc-scroll"
      tabIndex={0}
      role="region"
      aria-label="Requirements against your PC"
    >
      <table className="tc-table">
        <thead>
          <tr>
            <th scope="col">Part</th>
            <th scope="col">Needed</th>
            <th scope="col">Yours</th>
            <th scope="col">Result</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.part}>
              <th scope="row">{l.part}</th>
              <td>{l.need}</td>
              <td>{l.have}</td>
              <td>
                <StatusMark
                  status={TONE[l.verdict]}
                  text={VERDICT_TEXT[l.verdict]}
                />
                {l.why && (
                  <small className="tc-small" style={{ display: "block" }}>
                    {l.why}
                  </small>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
