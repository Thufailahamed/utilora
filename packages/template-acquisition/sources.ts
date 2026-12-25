import type { TemplateSource } from "./types.ts";

const VERIFIED = "2026-12-24";

/**
 * Research ledger for template sources. Approved means the source may be
 * scanned under the stated policy; every individual file still needs its own
 * license, author and embedded-asset verification before import.
 */
export const templateSources: TemplateSource[] = [
  {
    id: "libreoffice-extensions",
    name: "LibreOffice Extensions & Templates",
    homepage: "https://extensions.libreoffice.org/",
    termsUrl: "https://extensions.libreoffice.org/en/home",
    discoveryUrl:
      "https://extensions.libreoffice.org/en/extensions?Tags%5B%5D=118&ord=download_d&start=0",
    verificationDate: VERIFIED,
    status: "approved",
    region: "Global / The Document Foundation",
    languages: [
      "en",
      "de",
      "fr",
      "es",
      "pt",
      "it",
      "ja",
      "zh",
      "nl",
      "pl",
      "ru",
    ],
    methods: ["html-directory", "manual"],
    licensePolicy:
      "Per-template release license must be explicit. Batch 1 accepts CC0-1.0, CC-BY-4.0 and MIT page metadata with no conflicting embedded notice; CC-BY-SA, GPL, LGPL, AGPL, BSD-without-clause, missing or proprietary licenses are quarantined or rejected.",
    rateLimit:
      "Respectful HTML scan: 150 ms between listing pages, 4 concurrent detail fetches with 60 ms delay; cache metadata locally and do not bypass authentication.",
    robotsPolicy:
      "No robots.txt restriction was returned by the host on 2026-12-24; crawl only public directory pages and direct download links, no login-protected pages.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "conditional",
    competingUse: "unknown",
    embeddedAssetPolicy:
      "Inspect ODF meta.xml license fields and embedded font/image references. A conflict between the page license and file metadata quarantines the template. Fonts are mapped to system faces and not redistributed.",
    reason:
      "Large multilingual template directory with explicit per-release license metadata and direct ODF downloads.",
    notes: [
      "718 template listings discovered via tag 118; 335 supported-format listings carried CC-BY/CC0/MIT page metadata and were processed before per-file checks.",
      "Title/author fields are not displayed on all legacy pages; author evidence may come from ODF meta.xml dc:creator/initial-creator.",
      "The site footer's CC-BY-SA 3.0 notice covers site text and images, not the licensed template file; each file's release license governs.",
    ],
  },
  {
    id: "apache-openoffice-templates",
    name: "Apache OpenOffice Templates",
    homepage: "https://templates.openoffice.org/",
    termsUrl: "https://templates.openoffice.org/en/search.html",
    discoveryUrl: "https://templates.openoffice.org/en/search.html",
    verificationDate: VERIFIED,
    status: "approved",
    region: "Global / Apache Software Foundation",
    languages: ["en", "de", "fr", "es", "it", "nl", "ru"],
    methods: ["html-directory", "manual"],
    licensePolicy:
      "Per-template license and author must be displayed on the detail page (Public Domain, CC-BY-3.0/4.0, CC-BY-SA reviewed individually). Ambiguous BSD labels are rejected until clause text is verified.",
    rateLimit:
      "Polite HTML scan; direct downloads redirect to SourceForge, fetched without credentials.",
    robotsPolicy: "Public template detail pages and download redirects only.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "conditional",
    competingUse: "unknown",
    embeddedAssetPolicy:
      "Same ODF embedded metadata and license-conflict checks as LibreOffice Extensions.",
    reason:
      "Explicit per-template author and license table with direct ODF downloads; useful for additional public-domain and CC-BY designs.",
    notes: [
      "Older OpenOffice template library; many items predate 2015 and overlap LibreOffice Extensions, so duplicate detection is required.",
      "Skips entries labeled only BSD or without a clear license link.",
    ],
  },
  {
    id: "typst-templates",
    name: "Typst official templates (typst/templates)",
    homepage: "https://github.com/typst/templates",
    termsUrl: "https://github.com/typst/templates/blob/main/LICENSE",
    discoveryUrl: "https://github.com/typst/templates",
    verificationDate: VERIFIED,
    status: "approved",
    region: "Global",
    languages: ["en", "de", "fr"],
    methods: ["repository-scan", "git-clone"],
    licensePolicy:
      "Repository LICENSE is MIT-0 and each package's typst.toml repeats the license; only MIT-0 packages with author metadata are accepted.",
    rateLimit:
      "GitHub raw/API rate limits respected; shallow fetches; no authentication required.",
    robotsPolicy:
      "Public GitHub repository under GitHub terms; respect rate limits.",
    commercialUse: "yes",
    modification: "yes",
    redistribution: "yes",
    competingUse: "conditional",
    embeddedAssetPolicy:
      "Embedded fonts are referenced by name only and not redistributed; images are checked individually.",
    reason:
      "Official Typst-maintained template set with explicit MIT-0 license and author metadata.",
    notes: [
      "Eight templates discovered: appreciated-letter, badformer, cereal-words, charged-ieee, dashing-dept-news, icicle, unequivocal-ams, wonderous-book.",
      "Conversion uses the Typst source reconstruction adapter because no Typst compiler is bundled.",
    ],
  },
  {
    id: "typst-universe",
    name: "Typst Universe packages (typst/packages)",
    homepage: "https://typst.app/universe",
    termsUrl: "https://github.com/typst/packages",
    discoveryUrl:
      "https://github.com/typst/packages/tree/main/packages/preview",
    verificationDate: VERIFIED,
    status: "approved",
    region: "Global",
    languages: ["en", "de", "fr", "zh", "ja", "ko", "pl", "nl"],
    methods: ["repository-scan", "git-clone"],
    licensePolicy:
      "The packages repository is Apache-2.0 tooling, not a blanket template license. Each package's typst.toml license and bundled LICENSE must be on the allowlist (MIT, MIT-0, Apache-2.0, Unlicense, ISC, CC0-1.0, CC-BY-4.0); MIT AND MIT-0 accepted when both notices retained.",
    rateLimit:
      "Shallow partial git clone; raw file fetches only; respect GitHub limits.",
    robotsPolicy: "Public GitHub repository; no private or gated packages.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "conditional",
    competingUse: "unknown",
    embeddedAssetPolicy:
      "Check package LICENSE and typst.toml; fonts and images are not redistributed; any embedded asset with separate terms is rejected.",
    reason:
      "Large collection of community template packages with explicit package-level licenses and authors, covering resumes, letters, invoices, reports and slides.",
    notes: [
      "Selected packages were verified by reading each package's typst.toml and LICENSE before conversion.",
      "AGPL/GPL packages such as cyber-cv-letter, free-cv and deckz were rejected for batch 1 due copyleft review requirements.",
    ],
  },
  {
    id: "github-permissive-repos",
    name: "GitHub public template repositories (per-repository review)",
    homepage: "https://github.com/",
    termsUrl:
      "https://docs.github.com/en/site-policy/github-terms/github-terms-of-service",
    verificationDate: VERIFIED,
    status: "approved",
    region: "Global",
    languages: ["en", "multilingual"],
    methods: ["repository-scan", "git-clone"],
    licensePolicy:
      "A repository software license is not assumed to cover template files, fonts or images. Only repositories with an explicit LICENSE covering the imported files and author attribution reach import; per-file verification is mandatory.",
    rateLimit:
      "GitHub API/raw rate limits respected; unauthenticated core limit tracked; prefer raw or shallow git clone.",
    robotsPolicy:
      "Public repositories under GitHub terms only; no scraping of private or gated content.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "conditional",
    competingUse: "unknown",
    embeddedAssetPolicy:
      "Review repository LICENSE, README notices and image/font provenance before import.",
    reason:
      "Permissive open-source template repositories are a primary source for structured LaTeX, Markdown, HTML and JSON Resume files.",
    notes: [
      "Candidate repositories reviewed include jankapunkt/latexcv (MIT), billryan/resume (MIT), elipapa/markdown-cv (MIT), sproogen/modern-resume-theme (MIT) and JSON Resume theme repositories (MIT).",
      "Repository-level LICENSE alone did not qualify; collection records individual source URL, author and per-file evidence.",
    ],
  },
  {
    id: "openclipart",
    name: "Openclipart",
    homepage: "https://openclipart.org/",
    termsUrl: "https://openclipart.org/share",
    discoveryUrl: "https://openclipart.org/search/?query=certificate",
    verificationDate: VERIFIED,
    status: "approved",
    region: "Global",
    languages: ["en", "multilingual titles"],
    methods: ["html-directory", "manual"],
    licensePolicy:
      "Every accepted file must show the Openclipart CC0 1.0 license in page metadata; author and item URL recorded.",
    rateLimit:
      "Polite HTML search/detail/download requests; no bulk mirroring; 500 ms between file downloads.",
    robotsPolicy:
      "Public item pages and SVG download links; no login-required remix features.",
    commercialUse: "yes",
    modification: "yes",
    redistribution: "yes",
    competingUse: "allowed",
    embeddedAssetPolicy:
      "Reject SVGs with external references or embedded assets lacking a clear CC0 provenance.",
    reason:
      "CC0 vector designs and frames usable for editable template bases or original compositions with documented asset provenance.",
    notes: [
      "Searches covered certificate, resume, invoice, business card, stationery, planner and brochure terms.",
      "Most Openclipart artwork is outlined paths with no text; path-heavy files are used as rasterized CC0 artwork or rejected when no editability remains.",
    ],
  },
  {
    id: "public-domain-vectors",
    name: "Public Domain Vectors",
    homepage: "https://publicdomainvectors.org/",
    termsUrl: "https://publicdomainvectors.org/en/public-domain/",
    discoveryUrl: "https://publicdomainvectors.org/en/search/certificate",
    verificationDate: VERIFIED,
    status: "approved",
    region: "Global",
    languages: ["en", "multilingual"],
    methods: ["html-directory", "manual"],
    licensePolicy:
      "Each detail page must carry CC0 1.0 metadata and copyright notice; uploader/author recorded where shown.",
    rateLimit:
      "Polite HTML scan and single-file SVG downloads; no bulk scraping.",
    robotsPolicy:
      "Public search/detail pages and /download/<id> SVG endpoints only.",
    commercialUse: "yes",
    modification: "yes",
    redistribution: "yes",
    competingUse: "allowed",
    embeddedAssetPolicy:
      "Reject SVG files with embedded external references or unclear third-party assets.",
    reason:
      "CC0 vector frames, borders and poster/card artwork that can support original editable Utilora templates.",
    notes: [
      "Item metadata includes itemprop=license and copyrightNotice fields.",
      "Many vectors are decorative frames without text; they are credited as asset provenance rather than counted as fully editable imported templates.",
    ],
  },
  {
    id: "wikimedia-commons",
    name: "Wikimedia Commons",
    homepage: "https://commons.wikimedia.org/",
    termsUrl:
      "https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia",
    discoveryUrl: "https://commons.wikimedia.org/w/api.php",
    verificationDate: VERIFIED,
    status: "approved",
    region: "Global",
    languages: ["en", "multilingual"],
    methods: ["official-api", "manual"],
    licensePolicy:
      "Accept only CC0, public domain or CC-BY files with machine-readable extmetadata; share-alike, non-commercial or unclear files are excluded.",
    rateLimit:
      "MediaWiki API etiquette; max 1 request/second; no search during busy errors; include descriptive User-Agent.",
    robotsPolicy:
      "Commons API and public file pages only; respect 429/busy responses.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "conditional",
    competingUse: "unknown",
    embeddedAssetPolicy:
      "Check file page source, author and license templates; SVG files checked for embedded assets.",
    reason:
      "Holds public-domain and CC-licensed vector/document assets and templates with explicit file-level license metadata.",
    notes: [
      "Wikimedia search API returned cirrussearch-too-busy during the verification window; no batch 1 templates were copied from Commons.",
      "Approved for manual/API use after a stable response window and per-file license verification.",
    ],
  },
  {
    id: "overleaf-gallery",
    name: "Overleaf Template Gallery",
    homepage: "https://www.overleaf.com/latex/templates",
    termsUrl: "https://docs.overleaf.com/templates/licensing-and-copyright",
    verificationDate: VERIFIED,
    status: "research-only",
    region: "Global",
    languages: ["en", "multilingual"],
    methods: ["manual"],
    licensePolicy:
      "Every gallery entry displays its own license, often CC-BY-4.0, LPPL or CC-BY-NC-SA. Non-commercial and share-alike entries are incompatible or require individual review.",
    rateLimit:
      "Manual review only; no authenticated project download automation.",
    robotsPolicy:
      "Gallery pages can be viewed; project ZIP downloads require an Overleaf account/session and are not bypassed.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "conditional",
    competingUse: "unknown",
    embeddedAssetPolicy:
      "Publisher/university logos and bundled images need separate review.",
    reason:
      "High-quality LaTeX template collection, but downloads require authentication and many files carry NC/SA or bundled third-party assets.",
    notes: [
      "Recorded as research/reference source; no Overleaf files were downloaded or hosted in batch 1.",
      "GitHub repositories linked from individual gallery entries can be reviewed separately under github-permissive-repos.",
    ],
  },
  {
    id: "google-fonts",
    name: "Google Fonts",
    homepage: "https://fonts.google.com/",
    termsUrl: "https://fonts.google.com/knowledge/glossary/licensing",
    verificationDate: VERIFIED,
    status: "rejected",
    region: "Global",
    languages: ["multilingual"],
    methods: ["none"],
    licensePolicy:
      "Font files are licensed under SIL OFL or similar per-family licenses; Google Fonts does not provide page templates.",
    rateLimit: "Not used for template acquisition.",
    robotsPolicy: "Not applicable.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "conditional",
    competingUse: "unknown",
    embeddedAssetPolicy:
      "OFL reserved font names and license notice obligations apply if font binaries are redistributed.",
    reason:
      "Not a template source; supplies font software only. Batch 1 uses existing system font mappings and does not redistribute fonts.",
    notes: [
      "Could be evaluated later as a font asset source with OFL notice review.",
    ],
  },
  {
    id: "huggingface-datasets",
    name: "Hugging Face Datasets",
    homepage: "https://huggingface.co/datasets",
    termsUrl: "https://huggingface.co/docs/hub/repositories-licenses",
    verificationDate: VERIFIED,
    status: "rejected",
    region: "Global",
    languages: ["multilingual"],
    methods: ["none"],
    licensePolicy:
      "Licenses are per dataset and frequently research-only, gated, non-commercial or missing asset-level provenance; repository terms do not grant redistribution rights to contents.",
    rateLimit: "Not used for batch 1 acquisition.",
    robotsPolicy: "Not applicable.",
    commercialUse: "unknown",
    modification: "unknown",
    redistribution: "unknown",
    competingUse: "unknown",
    embeddedAssetPolicy:
      "Dataset provenance and embedded third-party templates would need item-level verification.",
    reason:
      "No verified template dataset with clean file-level licenses and author evidence was approved for batch 1.",
    notes: [
      "CC0 clipart dataset mirrors exist (for example nyuuzyou/openclipart) but duplicate Openclipart and add no licensing clarity.",
    ],
  },
  {
    id: "slidescarnival",
    name: "SlidesCarnival",
    homepage: "https://www.slidescarnival.com/",
    termsUrl: "https://www.slidescarnival.com/terms-of-use",
    verificationDate: VERIFIED,
    status: "rejected",
    region: "Global",
    languages: ["en", "es", "fr", "pt"],
    methods: ["none"],
    licensePolicy:
      "Templates are offered under CC-BY-4.0, but the site terms also prohibit reselling, sublicensing or redistributing the files as-is or as a separate attachment, and photographs have separate attribution conditions.",
    rateLimit: "Not harvested.",
    robotsPolicy: "Not harvested.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "no",
    competingUse: "prohibited",
    embeddedAssetPolicy:
      "Photographs supplied with templates require additional attribution and cannot be cleared in bulk.",
    reason:
      "Site-specific redistribution restriction conflicts with hosting a competing downloadable template library.",
    notes: ["Research link only; no files collected."],
  },
  {
    id: "slidesgo",
    name: "Slidesgo",
    homepage: "https://slidesgo.com/",
    termsUrl: "https://slidesgo.com/terms-conditions",
    verificationDate: VERIFIED,
    status: "rejected",
    region: "Global",
    languages: ["en", "es", "fr", "pt", "de", "it"],
    methods: ["none"],
    licensePolicy:
      "Terms prohibit sublicensing, selling, renting and distributing Slidesgo content or modified versions except as permitted embedded use; competing template libraries are not allowed.",
    rateLimit: "Not harvested.",
    robotsPolicy: "Not harvested.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "no",
    competingUse: "prohibited",
    embeddedAssetPolicy:
      "Stock illustrations/photos have platform-specific restrictions.",
    reason:
      "Redistribution and competing-library prohibitions are incompatible with Utilora's template catalog.",
    notes: ["Research link only; no files collected."],
  },
  {
    id: "presentationgo",
    name: "PresentationGO",
    homepage: "https://www.presentationgo.com/",
    termsUrl: "https://presentationgo.com/terms-conditions",
    verificationDate: VERIFIED,
    status: "rejected",
    region: "Global",
    languages: ["en"],
    methods: ["none"],
    licensePolicy:
      "Free templates permit editing and use in projects with credit, but explicitly prohibit reselling, redistributing or sublicensing templates, offering downloads on third-party platforms, or creating competing template resources.",
    rateLimit: "Not harvested.",
    robotsPolicy: "Not harvested.",
    commercialUse: "conditional",
    modification: "yes",
    redistribution: "no",
    competingUse: "prohibited",
    embeddedAssetPolicy:
      "AI images and stock assets have separate license terms.",
    reason:
      "Third-party redistribution and competing-library use are prohibited.",
    notes: ["Research link only; no files collected."],
  },
  {
    id: "microsoft-create",
    name: "Microsoft Create / Office templates",
    homepage: "https://create.microsoft.com/",
    termsUrl:
      "https://support.microsoft.com/en-us/office/foundations-experiences/download-free-pre-built-templates",
    verificationDate: VERIFIED,
    status: "rejected",
    region: "Global",
    languages: ["multilingual"],
    methods: ["none"],
    licensePolicy:
      "Microsoft terms allow using templates in documents and projects, but prohibit selling or redistributing individual Microsoft templates or bundling them as templates/graphics.",
    rateLimit: "Not harvested.",
    robotsPolicy: "Not harvested.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "no",
    competingUse: "prohibited",
    embeddedAssetPolicy:
      "Some templates include licensed stock content with additional restrictions.",
    reason:
      "Redistributing Microsoft template files in a template library is not permitted.",
    notes: ["Research link only; no files collected."],
  },
  {
    id: "canva",
    name: "Canva",
    homepage: "https://www.canva.com/",
    termsUrl: "https://www.canva.com/policies/content-license-agreement/",
    verificationDate: VERIFIED,
    status: "rejected",
    region: "Global",
    languages: ["multilingual"],
    methods: ["none"],
    licensePolicy:
      "Canva Content License permits use inside Canva designs but prohibits copying, downloading or distributing Pro/Free content as a standalone item and creating competing template products; API requires credentials.",
    rateLimit: "Not harvested.",
    robotsPolicy: "Not harvested.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "no",
    competingUse: "prohibited",
    embeddedAssetPolicy:
      "Stock photos, fonts and elements carry separate Canva licenses.",
    reason: "Platform license prohibits standalone template redistribution.",
    notes: ["Research link only; no files collected."],
  },
  {
    id: "adobe-express",
    name: "Adobe Express",
    homepage: "https://www.adobe.com/express/",
    termsUrl: "https://www.adobe.com/legal/terms.html",
    verificationDate: VERIFIED,
    status: "rejected",
    region: "Global",
    languages: ["multilingual"],
    methods: ["none"],
    licensePolicy:
      "Adobe general and product-specific terms restrict distributing stock assets/template files as standalone products; some free assets carry limited licenses and require attribution or are not cleared for template redistribution.",
    rateLimit: "Not harvested.",
    robotsPolicy: "Not harvested.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "no",
    competingUse: "prohibited",
    embeddedAssetPolicy:
      "Adobe Stock/font assets need separate licenses and are not redistributable as templates.",
    reason:
      "No compatible bulk template redistribution rights; mixed stock asset terms.",
    notes: ["Research link only; no files collected."],
  },
  {
    id: "template-net",
    name: "Template.net",
    homepage: "https://www.template.net/",
    termsUrl: "https://template.net/license-agreement",
    verificationDate: VERIFIED,
    status: "rejected",
    region: "Global",
    languages: ["en"],
    methods: ["none"],
    licensePolicy:
      "License agreement prohibits resale, redistribution, sublicensing, making templates available for download/view/copy, and creating competing template libraries.",
    rateLimit: "Not harvested.",
    robotsPolicy: "Not harvested.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "no",
    competingUse: "prohibited",
    embeddedAssetPolicy: "Individual assets may have additional restrictions.",
    reason:
      "Explicit prohibition on template redistribution and competing libraries.",
    notes: ["Research link only; no files collected."],
  },
  {
    id: "vertex42",
    name: "Vertex42",
    homepage: "https://www.vertex42.com/",
    termsUrl: "https://vertex42.com/terms.html",
    verificationDate: VERIFIED,
    status: "rejected",
    region: "Global",
    languages: ["en"],
    methods: ["none"],
    licensePolicy:
      "EULAs allow personal, educational, company or professional use of customized spreadsheets but prohibit selling, redistributing, publishing to an online gallery or placing the template/document on a public server without written permission.",
    rateLimit: "Not harvested.",
    robotsPolicy: "Not harvested.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "no",
    competingUse: "prohibited",
    embeddedAssetPolicy: "Some templates include licensed third-party content.",
    reason: "Public template library hosting is not licensed.",
    notes: ["Research link only; no files collected."],
  },
  {
    id: "figma-community",
    name: "Figma Community",
    homepage: "https://www.figma.com/community",
    termsUrl:
      "https://help.figma.com/hc/en-us/articles/360042296374-Figma-Community-copyright-and-licensing",
    verificationDate: VERIFIED,
    status: "research-only",
    region: "Global",
    languages: ["multilingual"],
    methods: ["manual"],
    licensePolicy:
      "Free Community resources vary: some default to CC-BY-4.0 while paid resources use the Community Paid Resource License, and individual files can carry extra restrictions. Embedded fonts, images and components need separate review.",
    rateLimit: "Manual review only; no authenticated/file-token API scraping.",
    robotsPolicy:
      "No automated file download or bypass of Figma access controls.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "conditional",
    competingUse: "unknown",
    embeddedAssetPolicy:
      "Fonts, images, plugins and component libraries inside files require individual clearance.",
    reason:
      "Potentially compatible per-file CC-BY resources, but no public bulk API with license/file-level clarity; manual export and asset review needed.",
    notes: [
      "Recorded as research catalog links only; no Figma files were copied in batch 1.",
    ],
  },
  {
    id: "gitlab-public-repos",
    name: "GitLab public repositories",
    homepage: "https://gitlab.com/explore/projects",
    termsUrl: "https://about.gitlab.com/terms/",
    verificationDate: VERIFIED,
    status: "research-only",
    region: "Global",
    languages: ["multilingual"],
    methods: ["none"],
    licensePolicy:
      "Per-repository LICENSE and per-file author verification required, identical to GitHub policy.",
    rateLimit: "Not harvested in batch 1.",
    robotsPolicy: "Public projects only if API/terms permit.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "conditional",
    competingUse: "unknown",
    embeddedAssetPolicy: "Per-file review required.",
    reason:
      "Researched as a repository source; no GitLab candidate passed quality/license review in the batch 1 discovery window.",
    notes: ["Approved policy path if a specific repository is verified later."],
  },
  {
    id: "us-government-works",
    name: "US Government / USWDS public resources",
    homepage: "https://designsystem.digital.gov/",
    termsUrl: "https://designsystem.digital.gov/about/",
    verificationDate: VERIFIED,
    status: "research-only",
    region: "United States",
    languages: ["en", "es"],
    methods: ["manual"],
    licensePolicy:
      "US federal works are generally public domain, but agency seals, logos, stock photos and third-party fonts can carry separate restrictions; no complete multi-category template pack with file-level clearance was identified.",
    rateLimit: "Manual review only.",
    robotsPolicy: "Public pages only.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "conditional",
    competingUse: "unknown",
    embeddedAssetPolicy:
      "Agency logos/seals and third-party assets must be excluded.",
    reason:
      "Useful design-system reference; not approved as a template file source in batch 1 without file-level provenance.",
    notes: ["No government files were copied."],
  },
  {
    id: "renderdoc-community-samples",
    name: "Open document sample communities / OASIS ODF samples",
    homepage: "https://www.oasis-open.org/",
    termsUrl: "https://www.oasis-open.org/policies-guidelines/ipr/",
    verificationDate: VERIFIED,
    status: "research-only",
    region: "Global",
    languages: ["en"],
    methods: ["manual"],
    licensePolicy:
      "Specification samples are technical fixtures rather than designed templates and need per-file terms.",
    rateLimit: "Manual review only.",
    robotsPolicy: "Public pages only.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "conditional",
    competingUse: "unknown",
    embeddedAssetPolicy: "Not applicable to batch 1.",
    reason:
      "Technical ODF/OOXML fixtures are useful for adapter tests, not a high-quality consumer template collection.",
    notes: [
      "Synthetic adapter fixtures are authored in tests instead of copying specification samples.",
    ],
  },
  {
    id: "svg-repo",
    name: "SVG Repo",
    homepage: "https://www.svgrepo.com/",
    termsUrl: "https://www.svgrepo.com/page/licensing",
    verificationDate: VERIFIED,
    status: "rejected",
    region: "Global",
    languages: ["en"],
    methods: ["none"],
    licensePolicy:
      "Default SVG Repo License allows commercial use but prohibits reselling/redistributing works as-is in a way similar to the SVG Repo site; individual collections carry mixed CC-BY, MIT, GPL, MPL and OFL terms.",
    rateLimit: "Not harvested.",
    robotsPolicy: "Not harvested.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "conditional",
    competingUse: "prohibited",
    embeddedAssetPolicy: "Mixed collection licenses require per-icon review.",
    reason:
      "Default license restricts redistributing a competing icon/vector library; mixed licenses add ambiguity.",
    notes: ["Research link only; no files collected."],
  },
  {
    id: "slidesgo-alternatives",
    name: "Free template directories (research sweep)",
    homepage: "https://www.template.net/",
    termsUrl: "https://template.net/license-agreement",
    verificationDate: VERIFIED,
    status: "rejected",
    region: "Global",
    languages: ["en"],
    methods: ["none"],
    licensePolicy:
      "Directories reviewed or referenced during the sweep either prohibit redistribution/competing libraries, require account/paywall access, or lack per-file license metadata.",
    rateLimit: "No automated harvesting.",
    robotsPolicy: "Not harvested.",
    commercialUse: "unknown",
    modification: "unknown",
    redistribution: "no",
    competingUse: "prohibited",
    embeddedAssetPolicy: "Mixed or unknown.",
    reason:
      "Grouped rejection record for low-clarity free template directories encountered during research; individual sites are not approved.",
    notes: ["Reference links only; no files collected or hosted."],
  },
  {
    id: "open-source-design-projects",
    name: "Open-source design repositories (Reveal.js, Slidev, Marp and community themes)",
    homepage: "https://github.com/topics/template",
    termsUrl:
      "https://docs.github.com/en/site-policy/github-terms/github-terms-of-service",
    verificationDate: VERIFIED,
    status: "research-only",
    region: "Global",
    languages: ["en", "multilingual"],
    methods: ["manual"],
    licensePolicy:
      "Per-repository MIT/Apache/CC licenses vary; theme CSS often depends on external fonts/images and presentation engines. Review engine-specific configuration before conversion.",
    rateLimit: "No bulk clone in batch 1.",
    robotsPolicy: "Public GitHub only.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "conditional",
    competingUse: "conditional",
    embeddedAssetPolicy:
      "Web fonts, stock photos and logos require separate checks.",
    reason:
      "Researched for future batch adapters (HTML/Slidev/Marp/Reveal themes); batch 1 prioritizes document and Office-style templates.",
    notes: ["No files collected from these engines in batch 1."],
  },
  {
    id: "jsonresume-theme-repos",
    name: "JSON Resume theme repositories (MIT)",
    homepage: "https://jsonresume.org/themes/",
    termsUrl:
      "https://github.com/jsonresume/jsonresume.org/blob/master/LICENSE",
    verificationDate: VERIFIED,
    status: "research-only",
    region: "Global",
    languages: ["en"],
    methods: ["manual"],
    licensePolicy:
      "Individual theme repositories commonly declare MIT, but a theme is code/CSS rather than a document template file and depends on npm packages/fonts.",
    rateLimit: "Not fetched for batch 1.",
    robotsPolicy: "Public GitHub only.",
    commercialUse: "conditional",
    modification: "conditional",
    redistribution: "conditional",
    competingUse: "conditional",
    embeddedAssetPolicy:
      "Icons, Font Awesome and web fonts need license review.",
    reason:
      "Researched as a potential source; JSON Resume content adapter exists, but theme CSS reproduction was not approved for batch 1.",
    notes: [
      "Sample JSON Resume documents may be used to test the JSON adapter; no theme files were copied.",
    ],
  },
  {
    id: "canva-alternative-design-tools",
    name: "Other freemium design tools (research sweep)",
    homepage: "https://www.figma.com/community",
    termsUrl: "https://www.figma.com/legal/tos/",
    verificationDate: VERIFIED,
    status: "rejected",
    region: "Global",
    languages: ["en"],
    methods: ["none"],
    licensePolicy:
      "Platform terms reserve rights or require account-bound exports; asset-level licenses vary.",
    rateLimit: "Not harvested.",
    robotsPolicy: "Not harvested.",
    commercialUse: "unknown",
    modification: "unknown",
    redistribution: "no",
    competingUse: "prohibited",
    embeddedAssetPolicy: "Unknown or platform-controlled.",
    reason:
      "No compatible redistribution terms identified in batch 1 research sweep.",
    notes: ["Research links only; no files collected."],
  },
];

export const approvedSourceIds = new Set(
  templateSources
    .filter((source) => source.status === "approved")
    .map((source) => source.id),
);

export function getSource(id: string): TemplateSource | undefined {
  return templateSources.find((source) => source.id === id);
}
