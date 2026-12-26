import "@/components/home/home.css";
import "@/components/home/hero-stage.css";
import "@/components/image/image-page.css";
import "@/components/video/video-page.css";
import "@/components/audio/audio-page.css";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getCategory, registry } from "@utilora/tool-registry";
import { AdSlot } from "@/components/ads/ad-slot";
import { AudioIcon } from "@/components/audio/audio-icon";
import { SoundJobs, SoundPads } from "@/components/audio/audio-sections";
import { AudioStudio } from "@/components/audio/audio-studio";
import { WeightText } from "@/components/home/weight-text";
import { JsonLd } from "@/components/seo/json-ld";
import { subcategoryHref, toolsInCategory } from "@/lib/catalog";
import { breadcrumbJsonLd, collectionPageJsonLd } from "@/lib/seo";
import { OG_IMAGE } from "@/lib/seo";

const DESCRIPTION =
  "Drop a recording and trim, clean, level, convert or join it. Hear every edit live and export M4A, Ogg or WAV, locally in your browser. No upload.";

export const metadata: Metadata = {
  title: "Audio editor and tools — trim, clean, louder, convert, join",
  description: DESCRIPTION,
  alternates: { canonical: "/audio" },
  openGraph: {
    title: "ZappyKit Audio — edit sound in your browser",
    description: DESCRIPTION,
    url: "/audio",
    type: "website",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "ZappyKit Audio — edit sound in your browser",
    description: DESCRIPTION,
    images: [OG_IMAGE.url],
  },
  robots: { index: true, follow: true },
};

const GROUPS = [
  {
    id: "cut",
    title: "Cut and arrange",
    description: "Exact times, for one file or for a script that runs many.",
    toolIds: [
      "audio_trimmer",
      "audio_cutter",
      "audio_splitter",
      "audio_merger",
      "audio_loop_maker",
      "audio_fade",
      "silence_remover",
    ],
  },
  {
    id: "time",
    title: "Speed and pitch",
    description: "Faster, slower, higher, lower or back to front.",
    toolIds: ["audio_speed_changer", "audio_pitch_changer", "reverse_audio"],
  },
  {
    id: "level",
    title: "Level and tone",
    description: "Loudness, noise, equalizer bands and channels.",
    toolIds: [
      "audio_volume_booster",
      "audio_normalizer",
      "audio_equalizer",
      "audio_noise_reduction",
      "audio_compressor_limiter",
      "stereo_to_mono",
      "mono_to_stereo",
      "audio_channel_splitter",
    ],
  },
];

const FAQS = [
  {
    q: "Is my recording uploaded?",
    a: "No. The studio reads the file from your device, edits it in your browser and writes the result in memory. It is saved when you press Download.",
  },
  {
    q: "Which files can I open?",
    a: "MP3, M4A, AAC, WAV, FLAC, Ogg and Opus, as far as your browser can decode them, and the sound of MP4, MOV, WebM and MKV videos. Files can be up to 500 MB and 40 minutes. Stereo over 20 minutes is opened in mono to save memory.",
  },
  {
    q: "Can I export MP3?",
    a: "Not yet. Browsers cannot write MP3 themselves. M4A plays on the same phones, computers and players, and sounds better at the same size. Where a browser cannot write M4A, you get Ogg and WAV.",
  },
  {
    q: "What does the loudness number mean?",
    a: "LUFS measures how loud something seems over its whole length, after the ITU-R BS.1770 standard. Many streaming services level music near −14 and podcasts near −16, and European broadcasters use −23.",
  },
  {
    q: "Can noise reduction save any recording?",
    a: "It helps with steady sounds such as hiss, fans and hum. It cannot remove echo, wind, clicks or other people talking, and at full strength it can make voices sound hollow. Compare with the original before you export.",
  },
  {
    q: "Can it take the singer out of a song?",
    a: "Only roughly. The option without the center removes what the left and right channels share. That is often the lead voice, but also bass and drums, and some reverb always stays.",
  },
];

export default function AudioCategoryHome() {
  const tools = toolsInCategory("audio");
  const category = getCategory("audio")!;
  const listed = new Set(GROUPS.flatMap((group) => group.toolIds));
  const groups = [
    ...GROUPS,
    {
      id: "more",
      title: "Convert and measure",
      description: "Change the format, look inside a file, test your speakers.",
      toolIds: tools
        .filter((tool) => !listed.has(tool.id))
        .map((tool) => tool.id),
    },
  ]
    .map((group) => ({
      ...group,
      tools: group.toolIds.flatMap(
        (id) => tools.find((tool) => tool.id === id) ?? [],
      ),
    }))
    .filter((group) => group.tools.length > 0);
  const topics = category.subcategories.filter((entry) =>
    tools.some((tool) => tool.topics.includes(entry.id)),
  );
  const jsonLd = [
    breadcrumbJsonLd([
      { label: "Home", href: "/" },
      { label: "Tools", href: "/tools" },
      { label: "Audio" },
    ]),
    collectionPageJsonLd({
      name: "ZappyKit Audio tools",
      description: DESCRIPTION,
      path: "/audio",
      tools,
    }),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQS.map((faq) => ({
        "@type": "Question",
        name: faq.q,
        acceptedAnswer: { "@type": "Answer", text: faq.a },
      })),
    },
  ];

  return (
    <div className="ut im vd au">
      <JsonLd data={jsonLd} />
      <AudioStudio />

      <section aria-labelledby="audio-pads">
        <div className="ut-head">
          <h2 id="audio-pads">
            <WeightText>One take, eight ways.</WeightText>
          </h2>
          <p>A quiet recording with some hiss. Switch pads while it plays.</p>
        </div>
        <SoundPads />
      </section>

      <section aria-labelledby="audio-jobs">
        <div className="ut-head">
          <h2 id="audio-jobs">
            <WeightText>Got a job in mind?</WeightText>
          </h2>
          <p>Choose one, pick your recording, and the settings are ready.</p>
        </div>
        <SoundJobs />
      </section>

      <AdSlot
        placement="category_infeed"
        pageType="category"
        categoryId="audio"
        contentLength={5000}
      />

      <section className="im-catalog" aria-labelledby="audio-catalog">
        <div className="ut-head">
          <h2 id="audio-catalog">
            <WeightText>Every knob, on its own.</WeightText>
          </h2>
          <p>
            {tools.length} single tools with every setting, also available to
            scripts and agents.
          </p>
        </div>
        {groups.map((group) => (
          <section
            key={group.id}
            className="im-group"
            aria-labelledby={`audio-group-${group.id}`}
          >
            <div className="im-group-head">
              <h3 id={`audio-group-${group.id}`}>
                {group.title} <span>{group.tools.length}</span>
              </h3>
              <p>{group.description}</p>
            </div>
            <ul>
              {group.tools.map((tool) => (
                <li key={tool.id}>
                  <Link
                    href={`/${tool.category}/${tool.slug}`}
                    className="im-tool"
                    prefetch={false}
                  >
                    <AudioIcon id={tool.id} />
                    <span>{tool.name}</span>
                    <ArrowUpRight className="im-out" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>

      <section className="im-private" aria-labelledby="audio-privacy">
        <h2 id="audio-privacy">
          <WeightText>Nobody else is listening.</WeightText>
        </h2>
        <dl>
          <div>
            <dt>Nothing is uploaded</dt>
            <dd>
              Decoding, editing and encoding happen in this tab. Close it and
              the recording is gone from memory.
            </dd>
          </div>
          <div>
            <dt>Always from the original</dt>
            <dd>
              Edits are a list, not a chain of copies. Change your mind and the
              sound is made again from your file.
            </dd>
          </div>
          <div>
            <dt>Details left behind</dt>
            <dd>
              Location, device and author tags are not written to the exported
              file.
            </dd>
          </div>
          <div>
            <dt>Limits, stated plainly</dt>
            <dd>
              Up to 500 MB and 40 minutes. Long recordings need a lot of memory,
              so phones may stop sooner.
            </dd>
          </div>
        </dl>
      </section>

      <AdSlot
        placement="category_below_content"
        pageType="category"
        categoryId="audio"
        contentLength={5000}
      />

      <section className="im-faq" aria-labelledby="audio-faq">
        <h2 id="audio-faq">
          <WeightText>Good to know.</WeightText>
        </h2>
        <div className="faq-list">
          {FAQS.map((faq) => (
            <details key={faq.q}>
              <summary>{faq.q}</summary>
              <p>{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="im-end" aria-label="More audio pages">
        <nav aria-label="Audio topics">
          {topics.map((topic) => (
            <Link
              key={topic.id}
              href={subcategoryHref(category, topic.id)}
              prefetch={false}
            >
              {topic.name}
            </Link>
          ))}
        </nav>
        <p>
          Working with pictures? See <Link href="/video">video</Link> and{" "}
          <Link href="/image">image tools</Link>, or{" "}
          <Link href="/tools">all {registry.length} tools</Link>.
        </p>
      </section>
    </div>
  );
}
