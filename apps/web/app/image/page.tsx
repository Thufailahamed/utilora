import "@/components/home/home.css";
import "@/components/home/hero-stage.css";
import "@/components/image/image-page.css";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { getTool, registry, type RegisteredTool } from "@utilora/tool-registry";
import { AdSlot } from "@/components/ads/ad-slot";
import { WeightText } from "@/components/home/weight-text";
import {
  ImagePersonalTools,
  ImageToolSearch,
  type ImageToolSummary,
} from "@/components/image/image-home-client";
import { ImageIcon } from "@/components/image/image-icon";
import { ImageLooks } from "@/components/image/image-looks";
import { ImageStudio } from "@/components/image/image-studio";
import { PdfIcon } from "@/components/pdf/pdf-icon";
import { JsonLd } from "@/components/seo/json-ld";
import { toolsInCategory } from "@/lib/catalog";
import { breadcrumbJsonLd, collectionPageJsonLd } from "@/lib/seo";
import { OG_IMAGE } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Image tools — convert, compress, resize, edit and inspect images",
  description:
    "80 local-first image tools: convert formats, compress to a target size, resize, crop, edit, create collages, passport photos, favicons, OCR and metadata removal.",
  alternates: { canonical: "/image" },
  openGraph: {
    title: "ZappyKit Image — complete local-first image toolkit",
    description:
      "Convert, compress, resize, edit, create and inspect images in your browser. No upload required for standard tools.",
    url: "/image",
    type: "website",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "ZappyKit Image — 80 image tools that run locally",
    description:
      "Convert, compress, resize, crop, enhance, create and inspect images locally in your browser.",
    images: [OG_IMAGE.url],
  },
  robots: { index: true, follow: true },
};

type ImageGroup = {
  id: string;
  title: string;
  description: string;
  toolIds: string[];
};

const IMAGE_GROUPS: ImageGroup[] = [
  {
    id: "convert",
    title: "Convert",
    description:
      "Move between JPG, PNG, WebP, AVIF, HEIC, SVG, TIFF, BMP, ICO and Base64.",
    toolIds: [
      "image_converter",
      "jpg_to_png",
      "png_to_jpg",
      "webp_to_jpg",
      "webp_to_png",
      "jpg_to_webp",
      "png_to_webp",
      "avif_to_jpg",
      "avif_to_png",
      "jpg_to_avif",
      "png_to_avif",
      "svg_to_png",
      "svg_to_jpg",
      "tiff_to_jpg",
      "tiff_to_png",
      "bmp_to_png",
      "heic_to_jpg",
      "heic_to_png",
      "image_to_ico",
      "image_to_base64",
    ],
  },
  {
    id: "compress",
    title: "Compress",
    description:
      "Set a quality or a target size. If a file cannot get smaller, you keep the original.",
    toolIds: [
      "image_compressor",
      "compress_jpg",
      "compress_png",
      "compress_webp",
      "compress_avif",
      "compress_gif",
      "image_compress_to_size",
      "bulk_image_compressor",
      "optimize_images_for_web",
      "progressive_jpeg",
    ],
  },
  {
    id: "resize",
    title: "Resize and crop",
    description:
      "By pixels, percent, print size or shape. One image or twenty.",
    toolIds: [
      "image_resizer",
      "bulk_image_resizer",
      "image_cropper",
      "circle_crop",
      "image_rotate",
      "image_flip",
      "image_aspect_ratio",
      "image_resize_percentage",
      "image_physical_size",
      "add_padding",
      "extend_image_canvas",
      "image_dpi",
    ],
  },
  {
    id: "edit",
    title: "Edit and enhance",
    description: "Light, color, sharpness and noise, with a live preview.",
    toolIds: [
      "image_brightness",
      "image_contrast",
      "image_saturation",
      "image_exposure",
      "image_temperature",
      "image_sharpen",
      "image_blur",
      "image_noise_reduction",
      "image_grayscale",
      "image_sepia",
      "image_invert",
      "image_auto_enhance",
    ],
  },
  {
    id: "background",
    title: "Background and AI",
    description: "Cut out, replace, upscale, erase, blur faces and read text.",
    toolIds: [
      "image_remove_background",
      "image_change_background",
      "image_make_transparent",
      "image_upscale",
      "image_remove_object",
      "image_pixelate",
      "image_blur_face",
      "image_ocr",
    ],
  },
  {
    id: "creative",
    title: "Create",
    description: "Collages, watermarks, captions, borders and memes.",
    toolIds: [
      "photo_collage",
      "image_watermark",
      "image_add_text",
      "image_add_border",
      "image_rounded_corners",
      "image_combine",
      "image_split_grid",
      "meme_generator",
    ],
  },
  {
    id: "social",
    title: "Social and ID",
    description: "Platform sizes, thumbnails, passport photos and favicons.",
    toolIds: [
      "passport_photo",
      "social_media_resizer",
      "youtube_thumbnail",
      "instagram_grid",
      "profile_picture",
      "favicon_generator",
    ],
  },
  {
    id: "inspect",
    title: "Inspect and protect",
    description:
      "See the metadata, remove it, pull the colors, compare two images.",
    toolIds: [
      "image_inspector",
      "image_remove_metadata",
      "image_palette",
      "image_compare",
    ],
  },
];

const IMAGE_FAQS = [
  {
    q: "Are ZappyKit image tools free and private?",
    a: "Yes. Standard image tools are guest-first, free and process files locally in your browser using Canvas/Skia, WebAssembly codecs and pixel algorithms. Images are not uploaded. The REST API only runs when you explicitly call it with an authorized key.",
  },
  {
    q: "Which image formats can I use?",
    a: "Input decoding supports PNG, JPEG, WebP, GIF, BMP, TIFF, AVIF, HEIC/HEIF (8/10-bit stills via lazy libheif WebAssembly), sanitized SVG and ICO. Output encoding supports PNG, JPEG, WebP, AVIF, BMP, GIF, ICO and Base64 text. HEIC output/encoding is not offered.",
  },
  {
    q: "Does Image Background Remover use AI?",
    a: "Yes — the default AI mode uses the local U²-Netp salient-object segmentation model (about 4.6 MB, Apache-2.0) via ONNX Runtime Web in your browser. It is a lightweight neural matte, not an external service; hair and complex edges still need review. A classical color-flood method remains available and auto mode falls back with an explicit warning only if the model cannot load.",
  },
  {
    q: "Can ZappyKit guarantee a 50 KB image?",
    a: "Not always. Compress to target size runs a bounded search over quality and (optionally) dimensions and reports targetMet=true or false with the closest achievable result. No compressor can guarantee arbitrary exact byte sizes without unacceptable quality loss.",
  },
  {
    q: "Is image upscaling AI super-resolution?",
    a: "Yes, optionally. Auto/AI modes run the local Swin2SR lightweight 2× neural model (about 7.1 MB, Apache-2.0) in overlapping tiles via ONNX Runtime Web; 3×/4× add a Lanczos3 remainder with an explicit warning. It still cannot know true hidden detail, and Classical Lanczos3 mode remains available.",
  },
  {
    q: "What happens when I remove metadata?",
    a: "JPEG, PNG and WebP metadata (EXIF, GPS, XMP, IPTC, comments, text chunks, thumbnails, and ICC unless kept) is removed at container level without recompressing pixels when EXIF orientation is 1. If orientation is rotated or AVIF/GIF is selected, pixels are decoded/re-encoded with orientation baked in, then verified metadata-free.",
  },
  {
    q: "Are passport photo presets a guarantee of acceptance?",
    a: "No. Presets record official source URLs and verification dates (2026-12-21) as formatting assistance. Requirements change and consulates may add rules; always verify the current official checklist and print at 100% scale. The tool never alters facial features.",
  },
  {
    q: "How do HEIC conversions work?",
    a: "HEIC to JPG and HEIC to PNG use a lazy-loaded libheif + libde265 WebAssembly decoder (LGPL-3.0) served from this site. Photos stay local and are never uploaded; the primary still image is decoded (SDR base layer; HDR gain maps are reported but not tone-mapped). HEIC encoding is not offered.",
  },
];

const WORKFLOWS: { title: string; steps: [label: string, href: string][] }[] = [
  {
    title: "Ready for a website",
    steps: [
      ["Resize", "/image/resize"],
      ["Convert to WebP", "/image/convert"],
      ["Compress", "/image/compress"],
      ["Remove metadata", "/image/remove-metadata"],
    ],
  },
  {
    title: "Product shots",
    steps: [
      ["Remove background", "/image/remove-background"],
      ["Change background", "/image/change-background"],
      ["Resize", "/image/resize"],
      ["Compress", "/image/compress"],
    ],
  },
  {
    title: "Social posts",
    steps: [
      ["Change shape", "/image/aspect-ratio"],
      ["Pick a platform", "/image/social-media-resizer"],
      ["Add text", "/image/add-text"],
      ["Compress", "/image/compress-jpg"],
    ],
  },
  {
    title: "Scans to PDF",
    steps: [
      ["Crop", "/image/crop"],
      ["Raise contrast", "/image/contrast"],
      ["Remove metadata", "/image/remove-metadata"],
      ["Make a PDF", "/pdf/images-to-pdf"],
    ],
  },
  {
    title: "Safe to share",
    steps: [
      ["Blur faces", "/image/blur-face"],
      ["Pixelate", "/image/pixelate"],
      ["Remove metadata", "/image/remove-metadata"],
      ["Compare", "/image/compare"],
    ],
  },
  {
    title: "A whole folder",
    steps: [
      ["Resize all", "/image/bulk-resize"],
      ["Compress all", "/image/bulk-compress"],
      ["Optimize for web", "/image/optimize-for-web"],
      ["Make favicons", "/image/favicon-generator"],
    ],
  },
];

const TOPICS = [
  "convert",
  "resize",
  "compress",
  "crop",
  "edit",
  "creative",
  "social",
  "analyze",
  "privacy",
];

function publishedTools(ids: string[]): RegisteredTool[] {
  return ids.flatMap((id) => {
    const tool = getTool(id);
    return tool && tool.category === "image" ? [tool] : [];
  });
}

function StepIcon({ href }: { href: string }) {
  const tool = registry.find(
    (item) => `/${item.category}/${item.slug}` === href,
  );
  if (!tool) return null;
  return tool.category === "pdf" ? (
    <PdfIcon id={tool.id} />
  ) : (
    <ImageIcon id={tool.id} />
  );
}

export default function ImageCategoryHome() {
  const allTools = toolsInCategory("image");
  const summaries: ImageToolSummary[] = allTools.map((tool) => ({
    id: tool.id,
    name: tool.name,
    slug: tool.slug,
    description: tool.description,
    keywords: [...tool.aliases, ...tool.topics],
  }));
  const listed = new Set(IMAGE_GROUPS.flatMap((group) => group.toolIds));
  const groups = [
    ...IMAGE_GROUPS,
    {
      id: "more",
      title: "More",
      description: "Newer image tools.",
      toolIds: allTools
        .filter((tool) => !listed.has(tool.id))
        .map((tool) => tool.id),
    },
  ]
    .map((group) => ({ ...group, tools: publishedTools(group.toolIds) }))
    .filter((group) => group.tools.length > 0);
  const jsonLd = [
    breadcrumbJsonLd([
      { label: "Home", href: "/" },
      { label: "Tools", href: "/tools" },
      { label: "Image" },
    ]),
    collectionPageJsonLd({
      name: "ZappyKit Image tools",
      description: metadata.description as string,
      path: "/image",
      tools: allTools,
    }),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: IMAGE_FAQS.map((faq) => ({
        "@type": "Question",
        name: faq.q,
        acceptedAnswer: { "@type": "Answer", text: faq.a },
      })),
    },
  ];

  return (
    <div className="ut im">
      <JsonLd data={jsonLd} />
      <ImageStudio
        tools={summaries}
        groups={groups.map(({ id, title, toolIds }) => ({
          id,
          title,
          toolIds,
        }))}
      />

      <section className="im-looks-section" aria-labelledby="image-looks">
        <div className="ut-head">
          <h2 id="image-looks">
            <WeightText>One photo, seven looks.</WeightText>
          </h2>
          <p>Pick a strip to run that edit on the whole picture.</p>
        </div>
        <ImageLooks />
      </section>

      <AdSlot
        placement="category_infeed"
        pageType="category"
        categoryId="image"
        contentLength={6000}
      />

      <section className="im-catalog" aria-labelledby="image-catalog">
        <div className="ut-head">
          <h2 id="image-catalog">
            <WeightText>{`All ${allTools.length} tools.`}</WeightText>
          </h2>
          <ImageToolSearch tools={summaries} />
        </div>
        <ImagePersonalTools tools={summaries} />
        {groups.map((group) => (
          <section
            key={group.id}
            id={`image-group-${group.id}`}
            className="im-group"
            aria-labelledby={`image-group-${group.id}-heading`}
          >
            <div className="im-group-head">
              <h3 id={`image-group-${group.id}-heading`}>
                {group.title} <span>{group.tools.length}</span>
              </h3>
              <p>{group.description}</p>
            </div>
            <ul>
              {group.tools.map((tool) => (
                <li key={tool.id}>
                  <Link
                    className="im-tool"
                    href={`/image/${tool.slug}`}
                    prefetch={false}
                  >
                    <ImageIcon id={tool.id} />
                    <span>{tool.name}</span>
                    <ArrowUpRight className="im-out" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>

      <section aria-labelledby="image-workflows">
        <div className="ut-head">
          <h2 id="image-workflows">
            <WeightText>Four steps, one go.</WeightText>
          </h2>
          <Link className="ut-btn" href="/workflows/templates">
            Run a workflow <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <ul className="im-flows">
          {WORKFLOWS.map((workflow) => (
            <li key={workflow.title}>
              <h3>{workflow.title}</h3>
              <ol>
                {workflow.steps.map(([label, href]) => (
                  <li key={label}>
                    <Link href={href} prefetch={false}>
                      <StepIcon href={href} />
                      {label}
                    </Link>
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
      </section>

      <section className="im-private" aria-labelledby="image-privacy">
        <h2 id="image-privacy">
          <WeightText>Your photos stay yours.</WeightText>
        </h2>
        <dl>
          <div>
            <dt>Nothing is uploaded</dt>
            <dd>
              Pixels are processed in this browser. Temporary copies expire on
              their own, and photo content is never logged.
            </dd>
          </div>
          <div>
            <dt>The AI is local too</dt>
            <dd>
              Background removal, object removal and upscaling use small models
              that load from this site the first time you need them.
            </dd>
          </div>
          <div>
            <dt>Limits, stated plainly</dt>
            <dd>
              Up to 16 MB, 16 megapixels and 12,000 px a side. Automatic face
              detection only works where the browser provides it; you can always
              mark areas by hand.
            </dd>
          </div>
          <div>
            <dt>Files are checked first</dt>
            <dd>
              Type is read from the file itself, not its name. SVGs with scripts
              or outside links are refused.
            </dd>
          </div>
        </dl>
      </section>

      <AdSlot
        placement="category_below_content"
        pageType="category"
        categoryId="image"
        contentLength={6000}
      />

      <section className="im-faq" aria-labelledby="image-faq">
        <h2 id="image-faq">
          <WeightText>Good to know.</WeightText>
        </h2>
        <div className="faq-list">
          {IMAGE_FAQS.map((faq) => (
            <details key={faq.q}>
              <summary>{faq.q}</summary>
              <p>{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="im-end" aria-label="More image pages">
        <nav aria-label="Image topics">
          {TOPICS.map((topic) => (
            <Link key={topic} href={`/topics/image/${topic}`} prefetch={false}>
              {topic}
            </Link>
          ))}
        </nav>
        <p>
          Building something? The same tools run from the{" "}
          <Link href="/developers">API, SDKs and CLI</Link> where supported, and
          through <Link href="/agents/tools">MCP for agents</Link>. Or see{" "}
          <Link href="/pdf">PDF tools</Link> and{" "}
          <Link href="/tools">all {registry.length} tools</Link>.
        </p>
      </section>
    </div>
  );
}
