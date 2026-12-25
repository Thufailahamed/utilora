import Link from "next/link";
import { Asterisk, Check, FileImage, Server } from "lucide-react";
import { WeightText } from "./weight-text";

/** Where a file goes: around the device, never past its edge. */
export function FileRoute({
  webCount,
  apiCount,
}: {
  webCount: number;
  apiCount: number;
}) {
  return (
    <section className="fr" aria-labelledby="route-title">
      <header className="ut-head">
        <h2 id="route-title">
          <WeightText>Your file stays in the room.</WeightText>
        </h2>
        <p>
          Image, PDF and file tools do the work in your browser. A remote tool
          always asks before it sends anything.
        </p>
      </header>
      <div className="fr-map" aria-hidden="true">
        <div className="fr-device">
          <span className="fr-label">Your device</span>
          <i className="fr-track" />
          <span className="fr-stop">
            <FileImage />
            <b>You pick it</b>
          </span>
          <span className="fr-stop is-work">
            <Asterisk strokeWidth={3} />
            <b>The tab does the work</b>
          </span>
          <span className="fr-stop">
            <Check strokeWidth={2.6} />
            <b>You save it</b>
          </span>
          <img className="fr-file" src="/home/image-a1.webp" alt="" />
        </div>
        <span className="fr-server">
          <Server />
          <b>Our servers</b>
          <small>Not needed</small>
        </span>
      </div>
      <dl>
        <div>
          <dt>tools run in the browser</dt>
          <dd>{webCount}</dd>
        </div>
        <div>
          <dt>accounts needed</dt>
          <dd>0</dd>
        </div>
        <div>
          <dt>
            also answer on the <Link href="/developers">API</Link>
          </dt>
          <dd>{apiCount}</dd>
        </div>
      </dl>
    </section>
  );
}
