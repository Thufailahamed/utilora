import type { Metadata } from "next";
import { Glow } from "@/components/deals/look";
import Link from "next/link";
import { DISCLOSURE } from "@utilora/deals-engine/catalog";
import { Badge, Prose } from "@/components/ui/primitives";
import { day, VERIFIED } from "@/lib/deals/format";
import { getDeals } from "@/lib/deals/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "How ZappyKit checks offers and earns money",
  description:
    "Where offers come from, what each check label means, how the order is decided, what affiliate links do and how to ask for a removal.",
  alternates: { canonical: "/deals/how-it-works" },
};
interface Source {
  id: string;
  name: string;
  homepage: string | null;
  terms_url: string | null;
  attribution: string | null;
  permission_note: string | null;
  last_success: number | null;
  deals: number;
}
export default async function HowItWorks() {
  const sources = await getDeals<Source[]>("/sources").catch(() => null);
  return (
    <Prose className="dl-prose">
      <Glow />
      <h1>How we check offers</h1>
      <p>
        An offer is listed when we can name its source. What the source does not
        say is shown as “not stated”. We do not guess prices, end dates or
        conditions, and we do not run countdowns without a real end date.
      </p>
      <h2 id="labels">What the labels mean</h2>
      <dl className="dl-terms">
        {Object.entries(VERIFIED).map(([k, v]) => (
          <div key={k}>
            <dt>
              <Badge tone={v.tone}>{v.label}</Badge>
            </dt>
            <dd>{v.note}</dd>
          </div>
        ))}
      </dl>
      <p>
        A link that opens proves nothing by itself. For offers from a merchant’s
        page, we look for the sentence that states the offer. If that sentence
        disappears, the offer goes to a person for review.
      </p>
      <h2>What “free” means here</h2>
      <p>
        Only things that cost nothing count as free. A trial is labelled as a
        trial. A free plan is labelled as a free plan, because it has limits.
        Something that comes with a purchase is labelled that way too.
      </p>
      <h2 id="order">How the order is decided</h2>
      <p>
        Each offer has a score from 0 to 100. Checks, the reliability of the
        source, value, freshness and member votes raise it. Open reports, old
        checks and doubtful prices lower it. Payment is not part of the
        calculation. Paid placements appear in their own labelled box.
      </p>
      <h2 id="money">How we earn money</h2>
      <p>
        {DISCLOSURE} When a link is an affiliate link, the offer page says so
        next to the button. We do not set affiliate cookies unless you press
        that button. Merchants cannot buy a check label or a higher score.
      </p>
      <h2 id="country">Countries and currencies</h2>
      <p>
        Prices stay in the currency of the source. If you choose a country, the
        offer page adds an estimate and names the day of the exchange rate.
        Offers with unknown availability stay in the list and are marked; turn
        on “Confirmed for my country” to hide them.
      </p>
      <h2 id="removal">Removal, corrections and disputes</h2>
      <p>
        If an offer is wrong, or uses your content or brand without permission,
        open it and choose “Report a problem”. Reports about rights and scams
        come first in the moderators’ list. Merchants can also{" "}
        <Link href="/deals/merchant">claim their store</Link> and end offers
        themselves. For anything else, use the{" "}
        <Link href="/contact">contact page</Link> and include the address of the
        offer.
      </p>
      <h2 id="privacy">Your data</h2>
      <p>
        You can read everything without a profile. We count clicks on offers
        with the country and the day, not with your name or address. Your
        profile page lets you download or delete what we store. Search words are
        kept as daily totals only, and never when they look like personal data.
      </p>
      {sources && sources.length > 0 && (
        <>
          <h2 id="sources">Sources</h2>
          <div className="dl-table" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Live offers</th>
                  <th>Why we may use it</th>
                  <th>Last read</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((s) => (
                  <tr key={s.id}>
                    <td>
                      {s.homepage ? (
                        <a href={s.homepage} target="_blank" rel="noopener">
                          {s.name}
                        </a>
                      ) : (
                        s.name
                      )}
                    </td>
                    <td>{s.deals}</td>
                    <td>
                      {s.permission_note}
                      {s.terms_url && (
                        <>
                          {" "}
                          <a href={s.terms_url} target="_blank" rel="noopener">
                            Terms
                          </a>
                        </>
                      )}
                    </td>
                    <td>{s.last_success ? day(s.last_success) : "Not yet"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Prose>
  );
}
