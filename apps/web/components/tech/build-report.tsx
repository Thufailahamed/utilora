// The checks and the power sum of a build. Used by the builder, by shared
// builds and by the two-part check.
import { CircleCheck, CircleHelp, CircleX, TriangleAlert } from "lucide-react";
import {
  power,
  STATUS_TEXT,
  worst,
  type Build,
  type Check,
  type Status,
} from "@utilora/tech-engine/compat";

const ICON = {
  ok: CircleCheck,
  conditions: TriangleAlert,
  no: CircleX,
  unknown: CircleHelp,
};
export function StatusMark({
  status,
  text,
}: {
  status: Status;
  text?: string;
}) {
  const Icon = ICON[status];
  return (
    <span className={`tc-status is-${status}`}>
      <Icon size={18} aria-hidden /> {text ?? STATUS_TEXT[status]}
    </span>
  );
}
const ORDER: Status[] = ["no", "conditions", "unknown", "ok"];
export function Checks({ checks }: { checks: Check[] }) {
  if (!checks.length)
    return (
      <p className="tc-small">
        Add two parts that touch each other, such as a CPU and a motherboard, to
        see checks.
      </p>
    );
  return (
    <ul className="tc-checks">
      {[...checks]
        .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status))
        .map((c) => (
          <li key={c.id}>
            <StatusMark status={c.status} text={c.title} />
            <span className="sr-only">{STATUS_TEXT[c.status]}. </span>
            <p>{c.detail}</p>
            {c.fix && c.status !== "ok" && <p className="tc-fix">{c.fix}</p>}
          </li>
        ))}
    </ul>
  );
}
export function Verdict({ checks }: { checks: Check[] }) {
  const s = worst(checks);
  const n = (x: Status) => checks.filter((c) => c.status === x).length;
  const text = {
    no: `${n("no")} ${n("no") === 1 ? "conflict" : "conflicts"}`,
    unknown: `No conflict found, ${n("unknown")} not checked`,
    conditions: `Fits, with ${n("conditions")} ${n("conditions") === 1 ? "condition" : "conditions"}`,
    ok: "Everything fits",
  }[s];
  return (
    <StatusMark
      status={checks.length ? s : "unknown"}
      text={checks.length ? text : "Nothing to check yet"}
    />
  );
}
export function PowerPanel({ build }: { build: Build }) {
  const p = power(build);
  if (!p.lines.length) return null;
  return (
    <section className="tc-power" aria-label="Power">
      <div className="tc-watts">
        <strong>{p.total.toLocaleString("en")} W</strong>
        <span>
          {p.suggested
            ? `${p.suggested.toLocaleString("en")} W supply suggested`
            : "Highest draw of the listed parts"}
        </span>
      </div>
      <div className="tc-stack" aria-hidden="true">
        {p.lines.map((l, i) => (
          <i
            key={l.name + i}
            style={{ flexGrow: l.watts }}
            className={l.basis === "rated" ? undefined : "is-soft"}
          />
        ))}
      </div>
      <details>
        <summary>How this adds up</summary>
        <dl>
          {p.lines.map((l, i) => (
            <div key={l.name + i}>
              <dt>
                {l.name}
                {l.basis === "allowance" ? " (our allowance)" : ""}
              </dt>
              <dd>{l.watts} W</dd>
            </div>
          ))}
        </dl>
        <p className="tc-small">
          The suggestion adds half again for short spikes and rounds up to the
          next 50 W.
        </p>
      </details>
      {p.missing.length > 0 && (
        <p className="tc-small">
          Not counted, because the power draw is not in our records:{" "}
          {p.missing.join(", ")}.
        </p>
      )}
    </section>
  );
}
