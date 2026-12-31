import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { DISCLOSURE } from "@utilora/deals-engine/catalog";
import {
  Coupons,
  Estimate,
  Feedback,
  GetDeal,
  ReportButton,
} from "@/components/deals/actions";
import {
  DealGrid,
  DealImage,
  DealPrice,
  toneStyle,
} from "@/components/deals/card";
import { LivePrices } from "@/components/deals/game-prices";
import { OfferTable, PriceHistory } from "@/components/deals/prices";
import { AlertButton, FollowButton, SaveButton } from "@/components/deals/save";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge, Breadcrumbs, Callout } from "@/components/ui/primitives";
import { ShareButton } from "@/components/ui/share-button";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import {
  countryName,
  day,
  headline,
  money,
  VERIFIED,
} from "@/lib/deals/format";
import { Glow } from "@/components/deals/look";
import { DealIcon } from "@/components/deals/icon";
import { getDeals } from "@/lib/deals/server";
import type { DealCard, DealPage } from "@/lib/deals/types";

export const revalidate = 60;
export const generateStaticParams = () => [];
type Props = { params: Promise<{ slug: string }> };
const load = cache(
  async (slug: string) =>
    (/^[a-z0-9-]{1,120}$/.test(slug)
      ? await getDeals<DealPage>(`/item/${slug}`, {}, 60)
      : null) ?? notFound(),
);

function trimTitle(text: string, max = 58) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return (space > 24 ? cut.slice(0, space) : cut).trim();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { deal: d } = await load((await params).slug);
  const baseTitle = d.seo_title ?? d.title;
  const withMerchant =
    !d.seo_title && !d.title.toLowerCase().includes(d.merchant.toLowerCase())
      ? `${d.title} at ${d.merchant}`
      : baseTitle;
  const title = trimTitle(
    withMerchant.length <= 58 ? withMerchant : baseTitle,
    58,
  );
  const description =
    d.seo_description ?? `${headline(d)}. ${d.summary}`.slice(0, 300);
  const image = d.image ? `/deals-api/img/${d.id}` : undefined;
  return {
    title,
    description,
    alternates: { canonical: `/deals/${d.slug}` },
    openGraph: {
      title,
      description,
      url: `/deals/${d.slug}`,
      ...(image ? { images: [image] } : {}),
    },
    // Unchecked offers and other stores' copies of a product are not indexed; ended offers stay reachable.
    robots:
      d.state === "published" && d.verification !== "pending"
        ? undefined
        : { index: false, follow: true },
  };
}
const known = (value: number | null, yes: string, no: string) =>
  value === null ? "Not stated" : value ? yes : no;
const More = ({
  title,
  deals,
  note,
}: {
  title: string;
  deals: DealCard[];
  note?: string;
}) =>
  deals.length ? (
    <section className="dl-section">
      <div className="dl-section-head">
        <h2>{title}</h2>
        {note && <p>{note}</p>}
      </div>
      <DealGrid deals={deals} />
    </section>
  ) : null;

export default async function DealView({ params }: Props) {
  const page = await load((await params).slug);
  const { deal: d, coupons, excluded, checks } = page;
  const live = d.state === "published" && !(d.expires && d.expires <= page.now);
  const status =
    VERIFIED[live ? d.verification : "expired"] ?? VERIFIED.pending!;
  const url = absoluteUrl(`/deals/${d.slug}`);
  const countries = d.countries?.split(",") ?? [];
  const steps =
    d.redemption
      ?.split("\n")
      .map((s) => s.trim())
      .filter(Boolean) ?? [];
  const game = /^cheapshark:(\d+)$/.exec(d.product_ref ?? "")?.[1];
  const crumbs = [
    { label: "Deals", href: "/deals" },
    { label: d.category, href: `/deals/category/${d.category_id}` },
    { label: d.title, href: `/deals/${d.slug}` },
  ];
  const terms: [string, React.ReactNode][] = [
    [
      "Ends",
      d.expires
        ? day(d.expires)
        : d.permanent
          ? "No end date, according to the source"
          : "No end date stated",
    ],
    [
      "Where",
      d.availability === "global"
        ? "Everywhere"
        : countries.length
          ? countries.map(countryName).join(", ")
          : "Not stated. Check availability in your country.",
    ],
    ...(excluded.length
      ? [["Not in", excluded.map(countryName).join(", ")] as [string, string]]
      : []),
    ["Payment card", known(d.card_required, "Needed", "Not needed")],
    [
      "Subscription",
      d.subscription_note ??
        known(d.subscription_required, "Needed", "Not needed"),
    ],
    ...(d.auto_renews !== null
      ? [
          [
            "Renews by itself",
            d.auto_renews ? "Yes. Cancel before it renews." : "No",
          ] as [string, string],
        ]
      : []),
    [
      "Who can use it",
      d.eligibility ??
        (d.student ? "Students" : d.startup ? "Startups" : "Not stated"),
    ],
    ...(d.shipping ? [["Delivery", d.shipping] as [string, string]] : []),
  ];
  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd(crumbs),
          ...(live
            ? [
                {
                  "@context": "https://schema.org",
                  "@type": "Offer",
                  name: d.title,
                  description: d.summary,
                  url,
                  seller: {
                    "@type": "Organization",
                    name: d.merchant,
                    ...(d.merchant_url ? { url: d.merchant_url } : {}),
                  },
                  ...(d.price_minor !== null && d.currency
                    ? {
                        price: (
                          d.price_minor /
                          10 **
                            (new Intl.NumberFormat("en", {
                              style: "currency",
                              currency: d.currency,
                            }).resolvedOptions().maximumFractionDigits ?? 2)
                        ).toString(),
                        priceCurrency: d.currency,
                      }
                    : {}),
                  ...(d.expires
                    ? { availabilityEnds: new Date(d.expires).toISOString() }
                    : {}),
                  ...(countries.length ? { eligibleRegion: countries } : {}),
                },
              ]
            : []),
        ]}
      />
      <Breadcrumbs items={[crumbs[0]!, crumbs[1]!, { label: d.title }]} />
      <article className="dl-deal" style={toneStyle(d.tone)}>
        <Glow />
        <div className="dl-deal-main">
          {d.image ? (
            <div
              className="dl-deal-art"
              style={
                {
                  "--art": `url(/deals-api/img/${d.id})`,
                } as React.CSSProperties
              }
            >
              <DealImage deal={d} eager />
            </div>
          ) : (
            <span className="dl-dot dl-dot-big">
              <DealIcon name={d.icon} size={28} />
            </span>
          )}
          <p className="dl-store">
            <Link href={`/deals/store/${d.merchant_slug}`}>{d.merchant}</Link>
            <span>{d.type_name}</span>
          </p>
          <h1>{d.title}</h1>
          <p className="dl-lead">{d.summary}</p>
          {!live && (
            <Callout tone="warning" title="This offer has ended">
              {d.state_reason ?? "It can no longer be used."}{" "}
              {page.alternatives.length || page.related.length
                ? "Similar live offers are below."
                : ""}
            </Callout>
          )}
          {d.body && d.body !== d.summary && (
            <div className="dl-body">
              {d.body.split(/\n+/).map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          )}
          {steps.length > 0 && (
            <section>
              <h2>How to get it</h2>
              {steps.length > 1 ? (
                <ol className="dl-steps">
                  {steps.map((s) => (
                    <li key={s}>{s.replace(/^\d+[.)]\s*/, "")}</li>
                  ))}
                </ol>
              ) : (
                <p>{steps[0]}</p>
              )}
            </section>
          )}
          {d.terms && (
            <section>
              <h2>Terms</h2>
              <p className="dl-pre">{d.terms}</p>
            </section>
          )}
          {page.offers.length > 1 && (
            <section>
              <h2>Same product, other stores</h2>
              <OfferTable offers={page.offers} current={d.slug} />
            </section>
          )}
          {page.prices.length > 0 && (
            <section>
              <h2>Price so far</h2>
              <PriceHistory prices={page.prices} />
              {d.product_slug && (
                <p>
                  <Link
                    className="dl-link"
                    href={`/deals/product/${d.product_slug}`}
                  >
                    Product page
                  </Link>
                </p>
              )}
            </section>
          )}
          {game && (
            <section>
              <h2>Prices right now</h2>
              <LivePrices gameId={game} />
            </section>
          )}
          <section>
            <h2>Where this comes from</h2>
            <p>
              {d.attribution ?? `Source: ${d.source}.`}{" "}
              {d.source_url && (
                <a
                  className="dl-link"
                  href={d.source_url}
                  target="_blank"
                  rel="noopener nofollow"
                >
                  Open the source page
                </a>
              )}
            </p>
            {d.price_evidence && <p>{d.price_evidence}</p>}
            {d.image_rights && d.image ? (
              <p className="dl-muted">Picture: {d.image_rights}</p>
            ) : null}
            {checks.length > 0 && (
              <ul className="dl-checks">
                {checks.map((c) => (
                  <li key={c.created + c.method}>
                    <time dateTime={new Date(c.created).toISOString()}>
                      {day(c.created)}
                    </time>{" "}
                    {c.evidence}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <aside className="dl-deal-side" aria-label="Get this offer">
          <div className="dl-ticket">
            <DealPrice deal={d} />
            {d.price_minor !== null &&
              d.original_minor !== null &&
              d.currency &&
              d.price_minor < d.original_minor && (
                <p>
                  You save {money(d.original_minor - d.price_minor, d.currency)}
                  .
                </p>
              )}
            {d.price_minor && d.currency ? (
              <Estimate minor={d.price_minor} currency={d.currency} />
            ) : null}
            {coupons.length > 0 && (
              <Coupons deal={d.id} coupons={coupons} live={live} />
            )}
            {live ? (
              <GetDeal
                id={d.id}
                merchant={d.merchant}
                affiliate={page.affiliate}
              />
            ) : (
              <p className="dl-over">
                Ended{d.expires ? ` on ${day(d.expires)}` : ""}
              </p>
            )}
            {live && page.affiliate && <p className="dl-muted">{DISCLOSURE}</p>}
            <dl className="dl-terms">
              {terms.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <p className="dl-status">
              <Badge tone={status.tone}>{status.label}</Badge>
              {d.last_verified ? (
                <span>Last check {day(d.last_verified)}</span>
              ) : null}
            </p>
            <p className="dl-muted">
              {status.note}{" "}
              <Link className="dl-link" href="/deals/how-it-works">
                What this means
              </Link>
            </p>
          </div>
          <div className="dl-row">
            {live && <SaveButton id={d.id} title={d.title} full />}
            <ShareButton title={d.title} />
            {d.product_slug && live && (
              <AlertButton
                kind="price_drop"
                target={d.product_slug}
                label="Alert on lower price"
              />
            )}
            <FollowButton
              kind="merchant"
              target={d.merchant_slug}
              name={d.merchant}
            />
            {live && <ReportButton deal={d.id} />}
          </div>
        </aside>
      </article>
      <Feedback page={page} live={live} />
      <More
        title={live ? "Free or cheaper instead" : "Live alternatives"}
        deals={page.alternatives}
      />
      <More title={`More from ${d.merchant}`} deals={page.store} />
      <More title={`Also in ${d.category}`} deals={page.related} />
    </>
  );
}
