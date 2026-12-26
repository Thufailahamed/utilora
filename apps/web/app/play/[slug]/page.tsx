import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Player } from "@/components/play/player";
import { Leaderboard } from "@/components/play/leaderboard";
import { AdSlot } from "@/components/ads/ad-slot";
import { Grid } from "@/components/play/game-card";
import {
  cards,
  categories,
  games,
  gamesOrigin,
  siteUrl,
} from "@/lib/play/games";
import { themeOf } from "@/lib/play/theme";

export const dynamicParams = false;
export const generateStaticParams = () => games.map((g) => ({ slug: g.slug }));
type Props = { params: Promise<{ slug: string }> };
const find = async (params: Props["params"]) => {
  const { slug } = await params;
  return games.find((g) => g.slug === slug);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const game = await find(params);
  if (!game) return {};
  return {
    title: `Play ${game.title} online free`,
    description: game.description,
    alternates: { canonical: `/play/${game.slug}` },
    openGraph: {
      title: `${game.title} — ZappyKit Play`,
      description: game.description,
      images: [`/play/thumbs/${game.slug}.jpg`],
    },
  };
}

export default async function GamePage({ params }: Props) {
  const game = await find(params);
  if (!game) notFound();
  const category = categories.find((c) => c.id === game.category)!;
  const related = cards
    .filter((g) => g.slug !== game.slug)
    .map((g) => ({
      g,
      s:
        (g.category === game.category ? 2 : 0) +
        g.tags.filter((t) => game.tags.includes(t)).length,
    }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 6)
    .map((x) => x.g);
  const controls = [
    game.input.includes("k") && "keyboard",
    game.input.includes("t") && "mouse and touch",
  ]
    .filter(Boolean)
    .join(", ");
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "VideoGame",
        name: game.title,
        description: game.description,
        url: `${siteUrl}/play/${game.slug}`,
        image: `${siteUrl}/play/thumbs/${game.slug}.jpg`,
        genre: category.name,
        gamePlatform: "Web browser",
        author: { "@type": "Person", name: game.developer },
        offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          ["Play", "/play"],
          [category.name, `/play/category/${category.id}`],
          [game.title, `/play/${game.slug}`],
        ].map(([name, path], i) => ({
          "@type": "ListItem",
          position: i + 1,
          name,
          item: `${siteUrl}${path}`,
        })),
      },
    ],
  };

  return (
    <article className="pl-game-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <nav className="pl-crumbs" aria-label="Breadcrumb">
        <Link href="/play">Play</Link>
        <span aria-hidden>/</span>
        <Link href={`/play/category/${category.id}`}>{category.name}</Link>
        <span aria-hidden>/</span>
        <span aria-current="page">{game.title}</span>
      </nav>
      <Player
        key={game.slug}
        slug={game.slug}
        title={game.title}
        category={game.category}
        theme={themeOf(game)}
        src={`${gamesOrigin}/${game.entry}`}
        highScore={game.capabilities.highScore}
        autoStart={!game.heavy}
      />
      <div className="pl-detail">
        <div className="pl-prose">
          <h1>{game.title}</h1>
          <p className="pl-lead">{game.description}</p>
          {game.capabilities.highScore && (
            <section>
              <h2>Leaderboard</h2>
              <Leaderboard slug={game.slug} title={game.title} />
            </section>
          )}
          {game.sections.map(([heading, items]) => (
            <section key={heading}>
              <h2>
                {heading === "Rules"
                  ? "How to play"
                  : heading === "Strategy"
                    ? "Tips and strategy"
                    : heading}
              </h2>
              <ul>
                {items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <aside className="pl-facts">
          <dl>
            <dt>Difficulty</dt>
            <dd>{game.difficulty}</dd>
            <dt>Players</dt>
            <dd>
              {game.capabilities.online
                ? "1 or 2, same device or online"
                : game.players > 1
                  ? "1 or 2, same device"
                  : "1"}
            </dd>
            <dt>Controls</dt>
            <dd>{controls}</dd>
            <dt>Developer</dt>
            <dd>{game.developer}</dd>
            <dt>Licence</dt>
            <dd>
              <a href={`${gamesOrigin}/licenses/${game.source}.txt`}>
                {game.license}
              </a>
            </dd>
            <dt>Source</dt>
            <dd>
              <a
                href={`${game.repo}/tree/${game.commit}`}
                rel="noopener noreferrer"
                target="_blank"
              >
                View source code
              </a>
            </dd>
          </dl>
          <p className="pl-muted">
            {game.attribution}.{" "}
            <Link href={`/play/credits#${game.slug}`}>Full credits</Link>
          </p>
        </aside>
      </div>
      <section>
        <h2>Questions</h2>
        {[
          [
            `Is ${game.title} free?`,
            "Yes. It runs in your browser with no download and no account.",
          ],
          [
            "Which devices work?",
            game.input.includes("t")
              ? "Computers, and phones or tablets with touch."
              : "Computers with a keyboard. It is not designed for touch.",
          ],
          [
            "Where is my progress saved?",
            "In this browser. A profile, where offered, syncs it between devices.",
          ],
        ].map(([q, a]) => (
          <details key={q} className="pl-fold">
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
      <AdSlot
        placement="tool_below_result"
        pageType="tool"
        contentLength={1200}
      />
      <section className="pl-section">
        <div className="pl-section-head">
          <h2>More like this</h2>
        </div>
        <Grid games={related} />
      </section>
    </article>
  );
}
