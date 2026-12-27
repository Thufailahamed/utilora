import "@/components/home/home.css";
import "@/components/home/worlds.css";
import type { Metadata } from "next";
import { registry } from "@utilora/tool-registry";
import { execute } from "@utilora/tool-runtime";
import { games } from "@/lib/play/games";
import { AdSlot } from "@/components/ads/ad-slot";
import { Bench, type Counts } from "@/components/home/bench";
import { BENCH_START } from "@/components/home/bench-start";
import { boardSets } from "@/components/home/board-data";
import { DealRail } from "@/components/home/deal-rail";
import { DesignLab } from "@/components/home/design-lab";
import { FileRoute } from "@/components/home/file-route";
import { HeroStage } from "@/components/home/hero-stage";
import { HomeCursor } from "@/components/home/home-cursor";
import { homeCategories } from "@/components/home/home-data";
import { HomeRoom } from "@/components/home/home-room";
import { PlayTable } from "@/components/home/play-table";
import { Sections } from "@/components/home/sections";
import { homeSections, sectionTotals } from "@/components/home/sections-data";
import { Shelves } from "@/components/home/shelves";
import { TechDuel } from "@/components/home/tech-duel";
import { ToolWheel } from "@/components/home/tool-wheel";
import {
  duelPhones,
  labGradients,
  shelfSheets,
  shelfSites,
  tableGames,
} from "@/components/home/worlds-data";
import { JsonLd } from "@/components/seo/json-ld";
import { websiteJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: { absolute: "ZappyKit: Free Online PDF, Image & Calculator Tools" },
  description:
    "Free online tools to edit PDFs, convert and compress images, and calculate anything in your browser. Plus games, templates and deals. No account needed.",
  alternates: { canonical: "/" },
};

/** First answers on the page come from the tools too, not from typed-in text. */
async function answer<T>(id: string, input: object): Promise<T> {
  const result = await execute(id, input, {
    environment: "node",
    randomUUID: () => crypto.randomUUID(),
    signal: new AbortController().signal,
  });
  if (result.state !== "completed")
    throw new Error(`${id} failed while rendering the homepage`);
  return result.output as T;
}

export default async function Home() {
  const wheel = homeCategories().filter((category) => category.art.length);
  const sections = homeSections();
  const count = (id: string) =>
    sections.find((section) => section.id === id)?.count ?? "";
  const on = (platform: string) =>
    registry.filter((tool) => tool.platforms.some((name) => name === platform))
      .length;
  const [phones, counts, converted, percent] = await Promise.all([
    duelPhones(),
    answer<Counts>("word_counter", { text: BENCH_START.text }),
    answer<{ display: string }>("convert_units", {
      query: BENCH_START.query,
      precision: 4,
      notation: "auto",
      locale: "en-US",
    }),
    answer<{ value: number }>("percentage_calculator", {
      mode: "of",
      a: BENCH_START.percent,
      b: BENCH_START.of,
    }),
  ]);

  return (
    <div className="ut">
      <JsonLd data={websiteJsonLd()} />
      <HomeCursor />
      <div className="hm">
        <HeroStage
          toolCount={registry.length}
          sets={boardSets()}
          gameCount={games.length}
          sections={sections}
        />
      </div>
      <Sections sections={sections} />
      <PlayTable suits={tableGames()} gameCount={games.length} />
      <Bench
        counts={counts}
        converted={converted.display}
        percent={percent.value}
      />
      <AdSlot
        placement="homepage_between_sections"
        index={1}
        pageType="home"
        contentLength={4000}
      />
      <DesignLab gradients={labGradients()} total={sectionTotals.design} />
      {phones.length > 1 && (
        <TechDuel phones={phones} total={sectionTotals.tech} />
      )}
      <ToolWheel toolCount={registry.length} categories={wheel} />
      <HomeRoom total={sectionTotals.home} />
      <Shelves
        sheets={shelfSheets()}
        sites={shelfSites()}
        templateCount={count("templates")}
        siteCount={count("discover")}
      />
      <DealRail />
      <AdSlot
        placement="homepage_between_sections"
        index={0}
        pageType="home"
        contentLength={4000}
      />
      <FileRoute webCount={on("web")} apiCount={on("api")} />
    </div>
  );
}
