import "@/components/home/home.css";
import "@/components/pdf/pdf-home.css";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Plus } from "lucide-react";
import { getTool } from "@utilora/tool-registry";
import { AdSlot } from "@/components/ads/ad-slot";
import { WeightText } from "@/components/home/weight-text";
import { PdfCatalog, PdfPersonalTools } from "@/components/pdf/pdf-home-client";
import { PdfStudio } from "@/components/pdf/pdf-studio";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs } from "@/components/ui/primitives";
import { toolsInCategory } from "@/lib/catalog";
import { PDF_GROUPS, type PdfToolGroup } from "@/lib/pdf-groups";
import { breadcrumbJsonLd, collectionPageJsonLd } from "@/lib/seo";
import { OG_IMAGE } from "@/lib/seo";

export const metadata: Metadata = {
  title: "PDF tools — merge, split, compress, convert, sign and OCR PDFs",
  description:
    "47 local-first PDF tools: merge, split, organize, compress to a target size, convert PDFs and images, edit, sign, fill forms, redact, OCR and compare.",
  alternates: { canonical: "/pdf" },
  openGraph: {
    title: "ZappyKit PDF — complete local-first PDF toolkit",
    description:
      "Organize, convert, edit, compress, protect and inspect PDFs in your browser. No upload required for standard tools.",
    url: "/pdf",
    type: "website",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "ZappyKit PDF — 47 PDF tools that run locally",
    description:
      "Merge, split, convert, edit, compress, sign, redact, OCR and compare PDFs locally in your browser.",
    images: [OG_IMAGE.url],
  },
  robots: { index: true, follow: true },
};

const DEFERRED_TOOLS = [
  {
    name: "Word, Excel and PowerPoint to PDF",
    reason:
      "Good results need a separate conversion service we do not run yet.",
  },
  {
    name: "HEIC to PDF",
    reason: "Turn the photo into a JPG with an image tool first.",
  },
  {
    name: "Certificate signatures",
    reason: "Sign PDF places a visible signature, not a cryptographic one.",
  },
];

/** Every result can move straight into the next tool on its page. */
const CHAINS: { title: string; note: string; steps: [string, string][] }[] = [
  {
    title: "Send a report",
    note: "Several files in, one light PDF out.",
    steps: [
      ["pdf_merge", "Merge"],
      ["pdf_add_page_numbers", "Number the pages"],
      ["pdf_compress", "Compress"],
    ],
  },
  {
    title: "Rescue a scan",
    note: "Pictures of text become text you can use.",
    steps: [
      ["pdf_ocr", "Read it with OCR"],
      ["pdf_to_text", "Extract text"],
    ],
  },
  {
    title: "Share it safely",
    note: "Remove the private parts, then lock the rest.",
    steps: [
      ["pdf_redact", "Redact"],
      ["pdf_edit_metadata", "Clear metadata"],
      ["pdf_protect", "Add a password"],
    ],
  },
  {
    title: "Photos to paperwork",
    note: "Receipts and snapshots on matching pages.",
    steps: [
      ["pdf_images_to_pdf", "Images to PDF"],
      ["pdf_resize", "Resize pages"],
      ["pdf_compress", "Compress"],
    ],
  },
];

const PDF_FAQS = [
  {
    q: "Are ZappyKit PDF tools free and private?",
    a: "Yes. Standard PDF tools are free, guest-first and run locally in your browser using PDF.js, pdf-lib, Canvas and WebAssembly. Your files are not uploaded. Remote API execution happens only when you explicitly call the API with an authorized key.",
  },
  {
    q: "Which PDF tools work without uploading my document?",
    a: "All 47 published PDF tools process files locally in the browser. Lightweight text tools may run in a local Web Worker; heavy rendering tools such as PDF to image, OCR, redaction and comparison use browser Canvas on your device.",
  },
  {
    q: "Does redaction really remove hidden text?",
    a: "Yes. Redact PDF re-renders every page with your boxes painted black and writes a brand-new image-only PDF without the original text layer, metadata, annotations, forms, attachments, scripts or hidden layers. The trade-off is that output text is no longer searchable.",
  },
  {
    q: "Can ZappyKit compress any PDF to an exact size such as 200 KB?",
    a: "Not always. Compress PDF to target size runs at most 10 bounded optimization attempts and shows the actual output size and every attempt. If your target is unreachable without unacceptable quality loss, it returns the closest achievable result with targetMet=false instead of pretending it succeeded.",
  },
  {
    q: "Can ZappyKit remove a PDF password I do not know?",
    a: "No. Unlock PDF requires the authorized password and never cracks, brute-forces or bypasses passwords. Protect PDF uses AES-256 or AES-128 encryption with user and owner passwords.",
  },
  {
    q: "Are visual signatures legally binding digital signatures?",
    a: "No. Sign PDF adds a visual electronic signature (drawn, typed or uploaded image). It is not a certificate-based cryptographic signature and does not guarantee legal validity in every jurisdiction. ZappyKit warns when existing signature fields are present.",
  },
  {
    q: "Can I edit text that already exists inside a PDF?",
    a: "Edit PDF adds new text, images, shapes, lines and freehand drawings on top of pages. It does not edit or reflow existing embedded text. Use Flatten PDF, Redact PDF or a dedicated PDF editor if you need deeper changes.",
  },
  {
    q: "Which PDF tools are not published yet?",
    a: "HEIC to PDF, Word to PDF, Excel to PDF and PowerPoint to PDF are not published because reliable implementations require a licensed HEIC decoder or an isolated LibreOffice/OnlyOffice conversion service. They are intentionally not shown as working tools.",
  },
];

function groupsFromRegistry(): PdfToolGroup[] {
  return PDF_GROUPS.flatMap((group) => {
    const tools = group.toolIds.flatMap((id) => {
      const tool = getTool(id);
      if (!tool || tool.category !== "pdf") return [];
      return {
        id: tool.id,
        name: tool.name,
        slug: tool.slug,
        description: tool.description,
        search: [
          tool.name,
          tool.description,
          tool.slug,
          ...tool.aliases,
          ...tool.topics,
        ]
          .join(" ")
          .toLowerCase(),
      };
    });
    return tools.length
      ? {
          id: group.id,
          title: group.title,
          description: group.description,
          tools,
        }
      : [];
  });
}

export default function PdfCategoryHome() {
  const allTools = toolsInCategory("pdf");
  const groups = groupsFromRegistry();
  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Tools", href: "/tools" },
    { label: "PDF" },
  ];
  const jsonLd = [
    breadcrumbJsonLd(breadcrumbItems),
    collectionPageJsonLd({
      name: "ZappyKit PDF tools",
      description: metadata.description as string,
      path: "/pdf",
      tools: allTools,
    }),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: PDF_FAQS.map((faq) => ({
        "@type": "Question",
        name: faq.q,
        acceptedAnswer: { "@type": "Answer", text: faq.a },
      })),
    },
  ];

  return (
    <div className="ut pd">
      <JsonLd data={jsonLd} />
      <Breadcrumbs items={breadcrumbItems} />
      <PdfStudio groups={groups}>
        <h1>
          <span>Drop a PDF.</span> <span>Pick the job.</span>
        </h1>
        <p className="pd-lead">
          Add your file once, then merge, sign, shrink, convert or lock it.{" "}
          {allTools.length} tools, and it never leaves your device.
        </p>
      </PdfStudio>
      <PdfPersonalTools groups={groups} />

      <section className="pd-all" aria-labelledby="pdf-all-title">
        <header className="ut-head">
          <h2 id="pdf-all-title">
            <WeightText>Or start with the tool.</WeightText>
          </h2>
          <p>
            All {allTools.length} published PDF tools. If a file is waiting
            above, it comes along.
          </p>
        </header>
        <PdfCatalog groups={groups} />
      </section>

      <AdSlot
        placement="category_infeed"
        pageType="category"
        categoryId="pdf"
        contentLength={6000}
      />

      <section className="pd-chains" aria-labelledby="pdf-chains-title">
        <header className="ut-head">
          <h2 id="pdf-chains-title">
            <WeightText>One file, several stops.</WeightText>
          </h2>
          <p>
            When a tool finishes, send its result straight to the next one. No
            saving and uploading in between.
          </p>
        </header>
        <ul>
          {CHAINS.map((chain) => (
            <li key={chain.title}>
              <div>
                <h3>{chain.title}</h3>
                <p>{chain.note}</p>
              </div>
              <ol>
                {chain.steps.map(([id, label]) => {
                  const tool = getTool(id);
                  return tool ? (
                    <li key={id}>
                      <Link href={`/pdf/${tool.slug}`} prefetch={false}>
                        {label}
                      </Link>
                      <ArrowRight aria-hidden="true" />
                    </li>
                  ) : null;
                })}
              </ol>
            </li>
          ))}
        </ul>
      </section>

      <section className="pd-facts" aria-labelledby="pdf-facts-title">
        <header className="ut-head">
          <h2 id="pdf-facts-title">
            <WeightText>It never leaves your desk.</WeightText>
          </h2>
          <p>
            Your browser opens the file and does the work. Passwords, signatures
            and contents are not stored or logged.
          </p>
        </header>
        <dl>
          <div>
            <dt>uploads for any tool here</dt>
            <dd>0</dd>
          </div>
          <div>
            <dt>pages in one PDF, at most</dt>
            <dd>500</dd>
          </div>
          <div>
            <dt>per file, at most</dt>
            <dd>
              16<small>MB</small>
            </dd>
          </div>
        </dl>
        <div className="pd-not">
          <h3>What it does not do</h3>
          <ul>
            {DEFERRED_TOOLS.map((item) => (
              <li key={item.name}>
                <strong>{item.name}</strong>
                <span>{item.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <AdSlot
        placement="category_below_content"
        pageType="category"
        categoryId="pdf"
        contentLength={6000}
      />

      <section className="pd-faq" aria-labelledby="pdf-faq-title">
        <h2 id="pdf-faq-title">
          <WeightText>Fair questions.</WeightText>
        </h2>
        <div>
          {PDF_FAQS.map((faq) => (
            <details key={faq.q}>
              <summary>
                {faq.q}
                <Plus aria-hidden="true" />
              </summary>
              <p>{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      <nav className="pd-next" aria-label="Related pages">
        {[
          ["/image", "Image tools", "Crop or shrink a picture first."],
          ["/workflows", "Workflows", "Chain several tools in one run."],
          ["/developers", "Developers", "The same PDF engine in code."],
          ["/agents/tools", "Agent tools", "PDF tools for your AI agent."],
        ].map(([href, title, copy]) => (
          <Link key={href} href={href!}>
            <strong>
              {title} <ArrowUpRight aria-hidden="true" />
            </strong>
            <span>{copy}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
