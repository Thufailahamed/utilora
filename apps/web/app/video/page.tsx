import "@/components/home/home.css";
import "@/components/home/hero-stage.css";
import "@/components/image/image-page.css";
import "@/components/video/video-page.css";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getCategory, registry } from "@utilora/tool-registry";
import { AdSlot } from "@/components/ads/ad-slot";
import { WeightText } from "@/components/home/weight-text";
import { JsonLd } from "@/components/seo/json-ld";
import { VideoIcon } from "@/components/video/video-icon";
import { VideoJobs, VideoScreens } from "@/components/video/video-sections";
import { VideoStudio } from "@/components/video/video-studio";
import { subcategoryHref, toolsInCategory } from "@/lib/catalog";
import { breadcrumbJsonLd, collectionPageJsonLd } from "@/lib/seo";
import { OG_IMAGE } from "@/lib/seo";

const DESCRIPTION =
  "Drop a video and trim, compress, crop, caption, convert or turn it into a GIF. Stack edits and export once, locally in your browser. No upload.";

export const metadata: Metadata = {
  title: "Video editor and tools — trim, compress, crop, convert, GIF",
  description: DESCRIPTION,
  alternates: { canonical: "/video" },
  openGraph: {
    title: "ZappyKit Video — edit a video in your browser",
    description: DESCRIPTION,
    url: "/video",
    type: "website",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "ZappyKit Video — edit a video in your browser",
    description: DESCRIPTION,
    images: [OG_IMAGE.url],
  },
  robots: { index: true, follow: true },
};

const GROUPS = [
  {
    id: "cut",
    title: "Cut and arrange",
    description:
      "Exact in and out points, offsets and lengths, for scripts and other editors.",
    toolIds: [
      "video_trim_planner",
      "video_splitter_planner",
      "video_cutter_planner",
      "video_merger_planner",
      "video_speed_planner",
      "video_loop_planner",
    ],
  },
  {
    id: "size",
    title: "Size and quality",
    description:
      "Work out resolution, bitrate and frame rate before a long render.",
    toolIds: [
      "video_aspect_ratio_changer",
      "video_resolution_changer",
      "video_bitrate_changer",
      "video_frame_rate_changer",
      "video_compressor",
      "compress_video_to_target_size",
      "bulk_video_compressor",
    ],
  },
  {
    id: "stills",
    title: "GIFs, stills and subtitles",
    description: "Inspect and shrink GIFs, pick thumbnails, retime captions.",
    toolIds: [
      "video_to_gif_planner",
      "video_thumbnail_generator",
      "gif_inspector",
      "gif_optimizer",
      "video_subtitle_editor",
    ],
  },
];

const FAQS = [
  {
    q: "Is my video uploaded?",
    a: "No. The studio reads the file from your device and uses your browser's own video decoder and encoder. The finished file is written in memory and saved when you press Download.",
  },
  {
    q: "Which files can I open?",
    a: "MP4, MOV, WebM and MKV up to 500 MB, as long as your browser can decode what is inside. H.264 and VP9 work almost everywhere. HEVC, common on iPhones, depends on the browser and the device.",
  },
  {
    q: "Do I lose quality?",
    a: "If you only trim, mute or change the wrapper, the picture is copied where possible instead of encoded again. Any other edit is encoded once, from the original, however many edits you stack.",
  },
  {
    q: "Will the file always hit the size I ask for?",
    a: "The studio aims a little under the target and tries again if the encoder runs over. If the target is out of reach for the length of the clip, you get the smallest result and a note that says so.",
  },
  {
    q: "How long does an export take?",
    a: "That depends on your device, the length and the picture size. You can cancel at any time and keep your settings.",
  },
  {
    q: "What happens to location and camera details?",
    a: "Title, location, device and other descriptive tags are left out of the exported file.",
  },
];

export default function VideoCategoryHome() {
  const tools = toolsInCategory("video");
  const category = getCategory("video")!;
  const listed = new Set(GROUPS.flatMap((group) => group.toolIds));
  const groups = [
    ...GROUPS,
    {
      id: "more",
      title: "More",
      description: "Look inside a file.",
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
      { label: "Video" },
    ]),
    collectionPageJsonLd({
      name: "ZappyKit Video tools",
      description: DESCRIPTION,
      path: "/video",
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
    <div className="ut im vd">
      <JsonLd data={jsonLd} />
      <VideoStudio />

      <section aria-labelledby="video-screens">
        <div className="ut-head">
          <h2 id="video-screens">
            <WeightText>One clip, every screen.</WeightText>
          </h2>
          <p>Pick a shape to see the sample clip recut for it.</p>
        </div>
        <VideoScreens />
      </section>

      <section aria-labelledby="video-jobs">
        <div className="ut-head">
          <h2 id="video-jobs">
            <WeightText>Got a job in mind?</WeightText>
          </h2>
          <p>Choose one, pick your video, and the settings are ready.</p>
        </div>
        <VideoJobs />
      </section>

      <AdSlot
        placement="category_infeed"
        pageType="category"
        categoryId="video"
        contentLength={5000}
      />

      <section className="im-catalog" aria-labelledby="video-catalog">
        <div className="ut-head">
          <h2 id="video-catalog">
            <WeightText>Numbers before pixels.</WeightText>
          </h2>
          <p>
            {tools.length} planners and inspectors, also available to scripts
            and agents.
          </p>
        </div>
        {groups.map((group) => (
          <section
            key={group.id}
            className="im-group"
            aria-labelledby={`video-group-${group.id}`}
          >
            <div className="im-group-head">
              <h3 id={`video-group-${group.id}`}>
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
                    <VideoIcon id={tool.id} />
                    <span>{tool.name}</span>
                    <ArrowUpRight className="im-out" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>

      <section className="im-private" aria-labelledby="video-privacy">
        <h2 id="video-privacy">
          <WeightText>Your footage stays yours.</WeightText>
        </h2>
        <dl>
          <div>
            <dt>Nothing is uploaded</dt>
            <dd>
              Decoding, editing and encoding happen in this tab. Close it and
              the clip is gone from memory.
            </dd>
          </div>
          <div>
            <dt>One pass, one encode</dt>
            <dd>
              Edits are a list, not a chain of copies. The export always starts
              from your original file.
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
              Up to 500 MB. Formats and speed depend on your browser and device.
              GIFs stop at 240 frames.
            </dd>
          </div>
        </dl>
      </section>

      <AdSlot
        placement="category_below_content"
        pageType="category"
        categoryId="video"
        contentLength={5000}
      />

      <section className="im-faq" aria-labelledby="video-faq">
        <h2 id="video-faq">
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

      <section className="im-end" aria-label="More video pages">
        <nav aria-label="Video topics">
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
          Working with sound or stills? See <Link href="/audio">audio</Link> and{" "}
          <Link href="/image">image tools</Link>, or{" "}
          <Link href="/tools">all {registry.length} tools</Link>.
        </p>
      </section>
    </div>
  );
}
