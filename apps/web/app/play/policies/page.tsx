import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Play privacy, cookies and community rules",
  description:
    "What ZappyKit Play stores, the one cookie it sets, rules for players and how to remove your data.",
  alternates: { canonical: "/play/policies" },
};

export default function PoliciesPage() {
  return (
    <div className="pl-prose">
      <h1>Privacy, cookies and community rules</h1>
      <p>
        These notes cover ZappyKit Play. The site-wide{" "}
        <Link href="/privacy">privacy policy</Link>,{" "}
        <Link href="/terms">terms</Link> and{" "}
        <Link href="/cookies">cookie policy</Link> also apply.
      </p>
      <h2>What stays on your device</h2>
      <ul>
        <li>Favorites, recently played games, scores, progress and saves.</li>
        <li>Offline copies of games you have opened.</li>
      </ul>
      <h2>What can be sent, where the online service is on</h2>
      <ul>
        <li>
          Daily totals of game starts, finishes and errors, with phone or
          desktop only. No player or address is stored with them. Browsers that
          send Do Not Track are not counted.
        </li>
        <li>
          If you create a profile: your chosen name, your synced progress and
          your scores. No email or password.
        </li>
        <li>A problem report you choose to send.</li>
      </ul>
      <h2>Cookie</h2>
      <p>
        Signing in sets one strictly necessary cookie, <code>utilora_play</code>
        , which scripts cannot read. Guests get no cookie from Play.
      </p>
      <h2>Online two-player</h2>
      <p>
        Invite-link games connect the two browsers directly, using a public STUN
        server to find a route. The other player can learn your IP address. Only
        invite people you know.
      </p>
      <h2>Children</h2>
      <p>
        Do not enter a real name or personal details. Parents can delete a
        profile from the profile page.
      </p>
      <h2>Community rules</h2>
      <ul>
        <li>No offensive or impersonating names.</li>
        <li>No automated or altered scores. They can be removed.</li>
      </ul>
      <h2>Removing your data</h2>
      <p>
        Your <Link href="/play/profile">profile page</Link> can export or erase
        device data and delete an online profile. For copyright complaints see{" "}
        <Link href="/play/licensing">licensing and takedowns</Link>.
      </p>
    </div>
  );
}
