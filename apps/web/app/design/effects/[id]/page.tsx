import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import {
  EFFECT_SUBJECTS,
  effectPoster,
  isCollectedPage,
  isReactEffect,
  transitionUrl,
  triggerNames,
  TRANSITIONS_REPO,
  type EffectCode,
  type EffectSubject,
} from "@utilora/tool-registry/effects";
import {
  transitionCode,
  transitionOptions,
  transitionPictures,
} from "@utilora/tool-registry/effects/transition";
import { AdSlot } from "@/components/ads/ad-slot";
import { EffectCard } from "@/components/effects/card";
import { CollectedCodeView, EffectCodeView } from "@/components/effects/code";
import { EffectStage } from "@/components/effects/stage";
import { Breadcrumbs } from "@/components/ui/primitives";
import {
  effectCode,
  effectPictures,
  effects,
  effectShader,
  effectSources,
  relatedEffects,
} from "@/lib/effect-data";
import "../../../gradients/gradients.css";
import "../../design.css";
import "../effects.css";

export const dynamicParams = false;
export const generateStaticParams = () => effects.map((e) => ({ id: e.id }));
type Props = { params: Promise<{ id: string }> };

async function find({ params }: Props) {
  const { id } = await params;
  const at = effects.findIndex((e) => e.id === id);
  if (at < 0) notFound();
  return { effect: effects[at]!, at };
}

const KINDS: Partial<Record<EffectSubject, string>> = {
  components: "UI component",
  buttons: "button",
  cards: "card",
  loaders: "loader",
  toggles: "switch",
  forms: "form element",
  charts: "chart",
  background: "background",
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { effect } = await find(props);
  const react = isReactEffect(effect);
  const kind = effect.file
    ? "WebGL image transition"
    : KINDS[effect.subject]
      ? `${react ? "React" : "CSS"} ${KINDS[effect.subject]}`
      : `${triggerNames(effect).split(", ")[0]!.toLowerCase()} effect`;
  return {
    title: `${effect.name}: free ${kind} with code`,
    description:
      `${effect.summary} Try it live, copy the code or download it. By ${effect.author}, MIT licence.`.slice(
        0,
        220,
      ),
    alternates: { canonical: `/design/effects/${effect.id}` },
    openGraph: { images: [effectPoster(effect.id)] },
  };
}

export default async function Page(props: Props) {
  const { effect, at } = await find(props);
  const glsl = effect.file ? await effectShader(effect.file) : undefined;
  const from = isCollectedPage(effect)
    ? effectSources[effect.source]
    : undefined;
  const react = isReactEffect(effect);
  // Pages from other projects are loaded in the browser from their own files.
  const code: EffectCode | undefined = glsl
    ? transitionCode(glsl, transitionPictures(effect.id, effectPictures))
    : await effectCode(effect.id);
  const parts = code && [
    ...(glsl ? [{ name: "Shader", text: glsl.trim() }] : []),
    { name: "HTML", text: code.html },
    { name: "CSS", text: code.css },
    ...(code.js ? [{ name: "JavaScript", text: code.js }] : []),
  ];
  const size = effects.length;
  const previous = effects[(at + size - 1) % size]!;
  const next = effects[(at + 1) % size]!;
  const subject = EFFECT_SUBJECTS.find((s) => s.slug === effect.subject)!;
  return (
    <div className="content-page grad dsn fx">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          // Escaped so a title cannot close the script element.
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SoftwareSourceCode",
            name: effect.name,
            description: effect.summary,
            programmingLanguage: effect.tech,
            author: {
              "@type":
                effect.file || effect.source === "uiverse"
                  ? "Person"
                  : "Organization",
              name: effect.author,
            },
            license: "https://opensource.org/license/mit",
          }).replaceAll("<", "\\u003c"),
        }}
      />
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Design", href: "/design" },
          { label: "Effects", href: "/design/effects" },
          { label: effect.name },
        ]}
      />
      <header className="fx-title">
        <div>
          <h1>{effect.name}</h1>
          <p>{effect.summary}</p>
        </div>
        <nav aria-label="Other effects">
          <Link
            href={`/design/effects/${previous.id}`}
            aria-label={`Previous: ${previous.name}`}
            prefetch={false}
          >
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          <Link
            href={`/design/effects/${next.id}`}
            aria-label={`Next: ${next.name}`}
            prefetch={false}
          >
            <ArrowRight size={20} aria-hidden="true" />
          </Link>
        </nav>
      </header>
      <EffectStage
        key={effect.id}
        effect={effect}
        code={code}
        options={glsl ? transitionOptions(glsl) : []}
      />
      <dl className="dsn-facts">
        <div>
          <dt>Reacts to</dt>
          <dd>{triggerNames(effect)}</dd>
        </div>
        <div>
          <dt>Kind</dt>
          <dd>
            <Link href={`/design/effects?kind=${subject.slug}`}>
              {subject.title}
            </Link>
          </dd>
        </div>
        <div>
          <dt>Made with</dt>
          <dd>{effect.tech.join(", ")}</dd>
        </div>
        <div>
          <dt>Author</dt>
          <dd>
            {effect.author}
            {from && (
              <>
                {effect.author !== from.title && ` in ${from.title}`} (
                <a href={effect.url} rel="noopener noreferrer">
                  original file
                </a>
                )
              </>
            )}
            {effect.file && (
              <>
                {" in "}
                <a href={TRANSITIONS_REPO} rel="noopener noreferrer">
                  GL Transitions
                </a>{" "}
                (
                <a href={transitionUrl(effect.file)} rel="noopener noreferrer">
                  original file
                </a>
                )
              </>
            )}
          </dd>
        </div>
        <div>
          <dt>Licence</dt>
          <dd>
            <a href={`/design/effects/licenses/${effect.source}.txt`}>
              {effect.license}
            </a>
            . Free for personal and commercial work. Keep the notice at the top
            of the code.
            {react && (
              <>
                {" "}
                The demo also contains{" "}
                <a href="/design/effects/licenses/packages.txt">
                  other packages
                </a>
                .
              </>
            )}
          </dd>
        </div>
        <div>
          <dt>Demo pictures</dt>
          <dd>
            Public domain. <Link href="/design/sources">See the credits</Link>
          </dd>
        </div>
      </dl>
      <div className="grad-head">
        <h2>The code</h2>
        <p>
          {glsl
            ? "The shader does the work. The JavaScript runs it on your pictures."
            : react
              ? "The original TypeScript. The zip adds the Tailwind theme and a page that runs without a build."
              : "Swap the pictures and words for your own."}
        </p>
      </div>
      {parts ? (
        <EffectCodeView key={`${effect.id}-code`} parts={parts} />
      ) : (
        <CollectedCodeView key={`${effect.id}-code`} effect={effect} />
      )}
      <div className="grad-head">
        <h2>More like this</h2>
        <Link href="/design/effects">All effects</Link>
      </div>
      <ul className="fx-grid is-small">
        {relatedEffects(effect, 4).map((e) => (
          <li key={e.id}>
            <EffectCard effect={e} />
          </li>
        ))}
      </ul>
      <AdSlot placement="category_below_content" pageType="directory" />
    </div>
  );
}
