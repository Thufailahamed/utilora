import "@/components/home/home.css";
import "@/components/home/tour.css";
import type { Metadata } from "next";
import { registry } from "@utilora/tool-registry";
import { execute } from "@utilora/tool-runtime";
import { AdSlot } from "@/components/ads/ad-slot";
import { Bench, type Counts } from "@/components/home/bench";
import { BENCH_START } from "@/components/home/bench-start";
import { boardSets, stripCategories } from "@/components/home/board-data";
import { Features } from "@/components/home/features";
import { FileRoute } from "@/components/home/file-route";
import { Film } from "@/components/home/film";
import { HeroStage } from "@/components/home/hero-stage";
import { HomeCursor } from "@/components/home/home-cursor";
import { homeCategories } from "@/components/home/home-data";
import { Keyboard } from "@/components/home/keyboard";
import { Reels } from "@/components/home/reels";
import { homeReels } from "@/components/home/reels-data";
import { ToolWheel } from "@/components/home/tool-wheel";
import { JsonLd } from "@/components/seo/json-ld";
import { websiteJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Everyday tools. One place.",
  description:
    "Use practical browser tools for text, images, files, calculations and code. Guest-first, local where possible, and connected to the API, MCP, SDKs and CLI.",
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
  const on = (platform: string) =>
    registry.filter((tool) => tool.platforms.some((name) => name === platform))
      .length;
  const [counts, converted, percent] = await Promise.all([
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
          categories={stripCategories()}
        />
        <Reels reels={homeReels()} />
        <Features />
        <Film />
      </div>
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
      <ToolWheel toolCount={registry.length} categories={wheel} />
      <Keyboard toolCount={registry.length} />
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
