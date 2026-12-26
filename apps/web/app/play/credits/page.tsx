import type { Metadata } from "next";
import Link from "next/link";
import { games, gamesOrigin } from "@/lib/play/games";

export const metadata: Metadata = {
  title: "Credits and licences",
  description:
    "Developer, licence, source commit and changes for every game on ZappyKit Play.",
  alternates: { canonical: "/play/credits" },
};

export default function Credits() {
  return (
    <div className="pl-prose">
      <h1>Credits and licences</h1>
      <p>
        Every game here is somebody&rsquo;s open-source work. Licence texts ship
        with the games at{" "}
        <a href={`${gamesOrigin}/licenses/`}>the games origin</a>.
      </p>
      {games.map((g) => (
        <section key={g.slug} id={g.slug} className="pl-credit">
          <h2>
            <Link href={`/play/${g.slug}`}>{g.title}</Link>
          </h2>
          <p>
            {g.attribution}. Developer: {g.developer}. Licence: {g.license}.
          </p>
          <p className="pl-muted">Assets: {g.assets}</p>
          <p className="pl-muted">Changes: {g.modifications}</p>
          <p className="pl-muted">
            Source:{" "}
            <a href={`${g.repo}/tree/${g.commit}`}>
              {g.repo.replace("https://github.com/", "")} at{" "}
              {g.commit.slice(0, 7)}
            </a>
            . Reviewed {g.reviewDate}.
            {g.sourceRequired &&
              " The distributed files are the unminified source, including our changes."}
          </p>
        </section>
      ))}
    </div>
  );
}
