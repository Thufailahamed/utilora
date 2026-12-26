import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Game licensing and takedowns",
  description:
    "How games on ZappyKit Play are reviewed, and how to report a copyright problem.",
  alternates: { canonical: "/play/licensing" },
};

export default function Licensing() {
  return (
    <div className="pl-prose">
      <h1>Game licensing and takedowns</h1>
      <section>
        <h2>How games are chosen</h2>
        <p>
          A game is published only after its code licence and assets have been
          reviewed. Games with non-commercial terms, unclear ownership or
          borrowed assets are not published. Developers and licences are listed
          in <Link href="/play/credits">Credits</Link>.
        </p>
      </section>
      <section>
        <h2>Copyright complaints</h2>
        <p>
          If you hold rights in something published here,{" "}
          <Link href="/contact">contact us</Link> with the game&rsquo;s address,
          the work concerned and proof of ownership. A reported game is
          unpublished while it is reviewed.
        </p>
      </section>
      <section>
        <h2>Your data</h2>
        <p>
          Favorites, recently played games, high scores and game saves stay in
          your browser. See the <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </section>
    </div>
  );
}
