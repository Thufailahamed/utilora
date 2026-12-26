// Controlled programmatic-SEO landing pages. Each entry reuses a canonical
// registry tool and engine, adds distinct task-specific guidance and FAQs, and
// is excluded from search/navigation clutter except via internal links.

export type LandingPage = {
  slug: string;
  toolId: string;
  preset?: Record<string, unknown>;
  generator?: {
    capabilityId: string;
    initialInputs?: Record<string, unknown>;
  };
  title: string;
  description: string;
  eyebrow: string;
  h1: string;
  lede: string;
  steps: string[];
  useCases: { title: string; body: string }[];
  detailsTitle: string;
  details: string[];
  privacy: string;
  faqs: { q: string; a: string }[];
  relatedToolIds: string[];
  relatedSlugs: string[];
};

export const LANDING_PAGES: readonly LandingPage[] = [
  {
    slug: "compress-pdf-to-100kb",
    toolId: "pdf_compress_to_size",
    preset: {
      targetSize: 100,
      allowRasterize: "yes",
      stripMetadata: "yes",
    },
    title: "Compress PDF to 100KB — Free, Private, Local",
    description:
      "Try to compress a PDF to 100 KB locally in your browser. The tool reports the closest reachable size honestly when 100 KB is not possible.",
    eyebrow: "PDF target-size compressor",
    h1: "Compress a PDF to 100 KB",
    lede: "Use a 100 KB target for strict upload forms, email attachments and portal limits. The optimizer tries bounded image recompression and optional rasterization, then shows the actual size and whether the 100 KB target was met.",
    steps: [
      "Drop or choose your PDF (up to 16 MB). Everything stays in this browser tab.",
      "Keep the target at 100 KB and decide whether image-only rasterization is allowed. Leave it on for scanned PDFs; turn it off to keep selectable text.",
      "Run Compress to target size and review the attempts table. Download the result only if the quality and size balance suits your document.",
    ],
    useCases: [
      {
        title: "Government and visa forms",
        body: "Many application portals reject documents above 100–200 KB. Run the compressor first, then check the portal preview for legibility.",
      },
      {
        title: "Email and helpdesk limits",
        body: "Trim a scanned invoice or ID copy so several attachments fit inside a mailbox cap without installing desktop software.",
      },
      {
        title: "Checking whether a target is realistic",
        body: "A text-heavy PDF may already be near 100 KB. A 40-page image scan usually cannot reach 100 KB legibly; the tool tells you the closest result instead of silently failing.",
      },
    ],
    detailsTitle: "How target-size compression works",
    details: [
      "The optimizer starts from image recompression and downsampling, then optionally lowers DPI and rasterizes pages when rasterization is allowed. It stops after at most 10 bounded attempts or when the target is reached.",
      "Rasterization converts pages to images. That removes selectable text, links, form fields and annotations, so disable it if you need a searchable PDF.",
      "When 100 KB is unreachable within the quality floor, the result is marked targetMet=false with the closest size and an explanation. Nothing is uploaded to a server.",
      "Encrypted or damaged PDFs must be unlocked or repaired first. PDFs with complex transparency, embedded fonts or huge scanned pages may compress less than expected.",
    ],
    privacy:
      "Compression runs locally with the shared ZappyKit PDF and image engines. Your file, page content and metadata never leave this device.",
    faqs: [
      {
        q: "Can every PDF be compressed to exactly 100 KB?",
        a: "No. A multi-page scanned document can lose legibility long before 100 KB. ZappyKit runs bounded attempts and returns the closest honest result with targetMet=false instead of claiming success.",
      },
      {
        q: "Will compressing to 100 KB remove text?",
        a: "Only if you allow rasterization and it is needed. With rasterization disabled, images are recompressed and text remains selectable. Check the attempts list before downloading.",
      },
      {
        q: "Is my PDF uploaded anywhere?",
        a: "No. The file is read in your browser using local PDF and image libraries; processing is local-first and does not require an account.",
      },
    ],
    relatedToolIds: ["pdf_compress", "pdf_compress_to_size", "pdf_inspector"],
    relatedSlugs: ["compress-pdf-to-200kb", "compress-image-to-100kb"],
  },
  {
    slug: "compress-pdf-to-200kb",
    toolId: "pdf_compress_to_size",
    preset: {
      targetSize: 200,
      allowRasterize: "yes",
      stripMetadata: "yes",
    },
    title: "Compress PDF to 200KB Online — No Upload",
    description:
      "Shrink a PDF toward 200 KB in your browser with bounded compression attempts, an honest targetMet result and a downloadable copy.",
    eyebrow: "PDF target-size compressor",
    h1: "Compress a PDF to 200 KB",
    lede: "200 KB is a common cap for résumés, certificates and online forms. Set the target, choose whether rasterization is acceptable, and see exact before/after sizes and attempts before downloading.",
    steps: [
      "Choose your PDF file. A 200 KB target works best for short text documents with a few images.",
      "Leave rasterization enabled for image-heavy scans, or turn it off to preserve searchable text and links.",
      "Select Compress to target size, check the actual output size and quality trade-off, then download the compressed PDF.",
    ],
    useCases: [
      {
        title: "Job application portals",
        body: "Many applicant tracking systems cap résumés at 200 KB. Compress a designed résumé, then verify the downloaded PDF opens cleanly.",
      },
      {
        title: "Certificates and one-page records",
        body: "Bring a signed certificate or statement under a 200 KB attachment limit while keeping the page readable.",
      },
      {
        title: "Fewer pages, less image bloat",
        body: "Remove oversized scanned images and duplicated metadata from short reports so sharing stays fast on mobile connections.",
      },
    ],
    detailsTitle: "What the 200 KB optimizer can and cannot do",
    details: [
      "The tool combines genuine image recompression, downsampling, metadata stripping and optional page rasterization across a small bounded search — no fake reserialization is reported as compression.",
      "If 200 KB is not reachable without dropping below the quality floor, the closest result is returned and labelled targetMet=false. Try disabling preservation of links/forms only if you accept an image-only PDF.",
      "Text-heavy PDFs with vector content may not shrink much; image-heavy scans usually shrink the most.",
      "Passwords and encryption are not bypassed. Unlock the PDF with its authorized password first, then compress.",
    ],
    privacy:
      "All parsing, rendering and encoding happens locally in the browser. No document bytes, filenames or metadata are sent to ZappyKit.",
    faqs: [
      {
        q: "Why did my PDF end up at 260 KB instead of 200 KB?",
        a: "The optimizer reached its quality or iteration floor and returned the closest result with targetMet=false. More aggressive rasterization or splitting the document may be needed.",
      },
      {
        q: "Does rasterizing at 200 KB hurt quality?",
        a: "It can soften small text because pages become images. Review the preview or download before submitting; disable rasterization if your portal requires selectable text.",
      },
      {
        q: "Can I use this on my phone?",
        a: "Yes. The responsive page works in mobile browsers, subject to your device memory for very large PDFs (the limit is 16 MB).",
      },
    ],
    relatedToolIds: ["pdf_compress", "pdf_compress_to_size", "pdf_to_jpg"],
    relatedSlugs: ["compress-pdf-to-100kb", "compress-image-to-100kb"],
  },
  {
    slug: "compress-image-to-100kb",
    toolId: "image_compress_to_size",
    preset: {
      targetSize: 100,
      format: "auto",
      minQuality: 25,
      allowResize: true,
      preserveTransparency: true,
      maxIterations: 18,
    },
    title: "Compress Image to 100KB — JPG, PNG, WebP Locally",
    description:
      "Compress a JPG, PNG, WebP or AVIF image toward 100 KB in your browser. Bounded quality and resize search with an honest target-met result.",
    eyebrow: "Image target-size compressor",
    h1: "Compress an image to 100 KB",
    lede: "Reduce a photo or screenshot toward 100 KB for upload forms, profile fields and ticketing systems. The tool searches sensible quality and dimension combinations locally and tells you if 100 KB was reached.",
    steps: [
      "Choose a JPG, PNG, WebP, AVIF, GIF, BMP or TIFF image (up to 16 MB / 16 MP).",
      "The 100 KB target and automatic format are preselected. Keep transparent PNGs as PNG/WebP if transparency matters.",
      "Run Compress to target size, compare the dimensions and actual bytes, then download the image.",
    ],
    useCases: [
      {
        title: "Profile and ID upload fields",
        body: "Bring a phone photo under a 100 KB upload limit without an image editor. The tool reports actual output dimensions and bytes.",
      },
      {
        title: "Faster web pages",
        body: "Compress blog thumbnails and hero images before uploading to a CMS so mobile visitors download less data.",
      },
      {
        title: "Marketplace and support tickets",
        body: "Attach a readable screenshot or product photo when a portal sets a 100 KB per-image cap.",
      },
    ],
    detailsTitle: "How the image size search stays honest",
    details: [
      "The compressor starts from real codec encoding at your chosen minimum quality (default 25) and lowers dimensions only when allowResize is enabled. It performs at most the configured number of attempts (18 here) and returns the closest result if 100 KB cannot be reached.",
      "Transparent images preserve alpha by default; flattening transparency to JPG can make files smaller but fills transparency with the chosen background color.",
      "Metadata is not fully preserved across re-encoding. EXIF orientation is baked into pixels so the image does not rotate unexpectedly.",
      "If the original is already smaller than 100 KB, the original bytes can be kept unchanged; the result reports the actual size either way.",
    ],
    privacy:
      "Decoding, resizing and encoding all run locally in your browser. Image bytes, metadata and OCR-free content stay on your device.",
    faqs: [
      {
        q: "What happens if 100 KB cannot be reached?",
        a: "The tool stops at its iteration or quality limit and returns the smallest acceptable attempt with targetMet=false, so you can decide whether to allow more resizing or choose a lower-quality result.",
      },
      {
        q: "Does compressing an image remove transparency?",
        a: "Only when you choose JPG or disable transparency preservation and re-encode to a format without alpha. Keep preserveTransparency on for logos and cutouts.",
      },
      {
        q: "Is HEIC supported for 100 KB compression?",
        a: "Decode HEIC to JPG or PNG first with the HEIC converter, then compress the resulting image toward 100 KB.",
      },
    ],
    relatedToolIds: [
      "image_compress_to_size",
      "image_compressor",
      "heic_to_jpg",
    ],
    relatedSlugs: [
      "compress-pdf-to-100kb",
      "compress-pdf-to-200kb",
      "heic-to-jpg",
    ],
  },
  {
    slug: "jpg-to-png",
    toolId: "jpg_to_png",
    preset: {},
    title: "JPG to PNG Converter — Lossless, Local, Free",
    description:
      "Convert a JPG or JPEG photo to a lossless PNG locally in your browser. Keep dimensions, bake in EXIF orientation and download the PNG instantly.",
    eyebrow: "Image format converter",
    h1: "Convert JPG to PNG",
    lede: "Turn a JPEG into a lossless PNG for editing, screenshots, design mockups or workflows that require PNG. The conversion runs entirely in your browser and preserves the original pixel dimensions.",
    steps: [
      "Select or drop a JPG/JPEG file up to 16 MB.",
      "Optional: set an output filename; leave it blank to use the automatic name.",
      "Convert to PNG, preview the result and download the lossless image.",
    ],
    useCases: [
      {
        title: "Editing without repeated JPEG loss",
        body: "PNG stores pixels losslessly, so repeated edits and saves in design tools do not add new JPEG artifacts.",
      },
      {
        title: "Tools that only accept PNG",
        body: "Some upload pipelines, OCR steps and favicon workflows require PNG input even when the source is a JPEG.",
      },
      {
        title: "Clean screenshots and diagrams",
        body: "Sharp text edges and flat UI colors often stay crisper in PNG than in compressed JPEG.",
      },
    ],
    detailsTitle: "What changes when JPG becomes PNG",
    details: [
      "JPEG is lossy; PNG is lossless. Converting decodes the JPEG pixels and encodes them as PNG without adding another lossy generation, but it cannot recover detail already lost in the original JPEG.",
      "PNG files are usually much larger than the JPEG source. If you need a small file, keep the JPG or compress the image toward a target size instead.",
      "EXIF orientation is applied to pixels so the PNG appears upright in viewers that ignore EXIF. Transparent areas are not invented because JPEG has no alpha channel.",
      "Maximum input is 16 MB and 16 megapixels; very large or unusual CMYK JPEGs may be normalised to RGB.",
    ],
    privacy:
      "The JPEG is decoded and encoded to PNG locally in your browser. No image data or metadata leaves this device.",
    faqs: [
      {
        q: "Is JPG to PNG conversion lossless?",
        a: "The PNG output is a lossless representation of the pixels decoded from the JPEG. It cannot restore detail that the original JPEG compression discarded.",
      },
      {
        q: "Why is my PNG file bigger than the JPG?",
        a: "PNG uses lossless compression designed for graphics and screenshots. Photographs generally stay smaller as JPG or WebP; use the image compressor if size matters.",
      },
      {
        q: "Can I convert PNG back to JPG?",
        a: "Yes. Use the PNG to JPG tool when you need a smaller photo and can accept lossy compression or flatten transparency.",
      },
    ],
    relatedToolIds: [
      "jpg_to_png",
      "png_to_jpg",
      "image_converter",
      "heic_to_jpg",
    ],
    relatedSlugs: ["heic-to-jpg", "compress-image-to-100kb"],
  },
  {
    slug: "heic-to-jpg",
    toolId: "heic_to_jpg",
    preset: { quality: 90, background: "#ffffff" },
    title: "HEIC to JPG Converter — Local iPhone Photo Convert",
    description:
      "Convert iPhone HEIC or HEIF photos to JPG locally in your browser using libheif WebAssembly. Adjust quality and background; no photo upload.",
    eyebrow: "HEIC image converter",
    h1: "Convert HEIC to JPG",
    lede: "Make iPhone HEIC/HEIF photos open on Windows, Android, older editors and upload forms that only accept JPG. Decoding happens locally with libheif WebAssembly; your photos are not uploaded.",
    steps: [
      "Choose a HEIC or HEIF photo (up to 16 MB). Safari, Chrome, Edge and Firefox are supported with WebAssembly.",
      "Set JPG quality (90 is a good balance) and a background color for any transparent or auxiliary regions.",
      "Convert to JPG, check the preview and download the compatible photo.",
    ],
    useCases: [
      {
        title: "Sharing iPhone photos with Windows or Android",
        body: "JPG opens in every photo viewer and messaging app, avoiding HEIC compatibility gaps on older devices.",
      },
      {
        title: "Upload forms that reject HEIC",
        body: "Convert before attaching to job portals, insurance claims or school forms that only accept JPG or PNG.",
      },
      {
        title: "Preparing photos for a CMS",
        body: "Convert iPhone shots to JPG and optionally compress them toward a target size before uploading.",
      },
    ],
    detailsTitle: "HEIC decoding details and limits",
    details: [
      "Decoding uses the approved LGPL-3.0 libheif/libde265 WebAssembly build shipped with ZappyKit. HEIC files containing HEVC image sequences or unusual auxiliary images may fail with a clear message.",
      "HEIC encoding is not provided, and HDR gain maps are not authored. The output is a standard 8-bit JPG with the requested quality.",
      "The converted JPG is usually larger than the original HEIC because HEVC is more efficient than JPEG; compress to a target size afterwards if needed.",
      "Maximum input is 16 MB; images above the 16 MP cap are rejected rather than exhausting device memory.",
    ],
    privacy:
      "HEIC bytes stay in your browser. The libheif WebAssembly decoder is loaded from the same origin; no photos, EXIF or location metadata are transmitted.",
    faqs: [
      {
        q: "Why won't my HEIC file open?",
        a: "Some HEIC variants use features not covered by the bundled libheif/libde265 build, or the file may be damaged. Try exporting a standard HEIC from your iPhone or convert to PNG if the photo has transparency.",
      },
      {
        q: "Does converting HEIC to JPG preserve location metadata?",
        a: "The converter focuses on image pixels and orientation rather than copying all EXIF fields. Use the image metadata remover if you want to be certain GPS data is stripped before sharing.",
      },
      {
        q: "Is this safe for private photos?",
        a: "Your photos are decoded locally and never uploaded. The page can work offline after the decoder is cached.",
      },
    ],
    relatedToolIds: [
      "heic_to_jpg",
      "heic_to_png",
      "image_compressor",
      "image_remove_metadata",
    ],
    relatedSlugs: ["jpg-to-png", "compress-image-to-100kb"],
  },
  {
    slug: "remove-image-background",
    toolId: "image_remove_background",
    preset: {
      method: "auto",
      tolerance: 36,
      feather: 2,
      backgroundColor: "transparent",
    },
    title: "Remove Image Background Locally — Free & Private",
    description:
      "Remove a photo background locally in your browser with a lightweight on-device U²-Netp segmentation model and an explicit classical fallback.",
    eyebrow: "Local background remover",
    h1: "Remove the background from an image",
    lede: "Cut out a product, portrait or pet with an edge-aware on-device model, then keep transparency or swap in a solid color. No account, no upload and no hidden AI claim: the result always reports whether the neural model or a classical fallback ran.",
    steps: [
      "Choose a PNG, JPG, WebP or AVIF image up to 16 MB / 16 MP.",
      "Keep method on Auto to use the local U²-Netp model when it loads and the classical color flood fallback otherwise, or choose a method explicitly.",
      "Run Remove background, inspect the cutout edges and download the transparent PNG or recolored result.",
    ],
    useCases: [
      {
        title: "Product listings",
        body: "Remove a clean studio backdrop so products sit on white, brand colors or transparent marketplace cards.",
      },
      {
        title: "Profile and presentation cutouts",
        body: "Create a transparent portrait for slides or avatars without uploading a face to a third-party service.",
      },
      {
        title: "Quick thumbnails and social graphics",
        body: "Cut out an object and add a solid background color for a simple poster or thumbnail.",
      },
    ],
    detailsTitle: "Neural model, fallback and honest limits",
    details: [
      "The segmenter uses the lightweight U²-Netp model loaded lazily from same-origin /image-models assets. On slower devices or when WASM/ONNX is unavailable, Auto falls back to a color flood from image edges and states this in the result.",
      "Hair, motion blur, transparent glass, similar foreground/background colors and busy scenes are genuinely hard. Review edges; use feather to soften harsh boundaries and tolerance for the classical mode.",
      "The output keeps the original dimensions. Background color can stay transparent (PNG) or be flattened to a solid color. Processing stays within the 16 MB / 16 MP input caps.",
      "No face recognition or biometric profiles are created; the model only estimates a salient foreground mask.",
    ],
    privacy:
      "The image and model inference run on your device. Images, masks and filenames are never sent to a server.",
    faqs: [
      {
        q: "What does 'method: auto' do?",
        a: "Auto tries the local U²-Netp neural segmentation model first. If the model cannot load or run, it falls back to the documented classical color-flood algorithm and marks the fallback in the result.",
      },
      {
        q: "Why are the edges around hair imperfect?",
        a: "The compact model runs locally without a cloud GPU and under a 1024 px working limit. Fine hair and translucent edges benefit from feathering or manual cleanup in an editor.",
      },
      {
        q: "Does background removal work offline?",
        a: "Yes for the classical fallback and once the model assets are cached. The page requests the model lazily from the same origin, not an external API.",
      },
    ],
    relatedToolIds: [
      "image_remove_background",
      "image_change_background",
      "image_make_transparent",
    ],
    relatedSlugs: ["compress-image-to-100kb", "jpg-to-png"],
  },
  {
    slug: "wifi-qr-code-generator",
    toolId: "generator_codes",
    generator: {
      capabilityId: "qr_wifi",
      initialInputs: {
        ssid: "Guest Wi-Fi",
        password: "change-me-123",
        encryption: "WPA",
      },
    },
    title: "Wi-Fi QR Code Generator — Free, Local, Printable",
    description:
      "Create a Wi-Fi QR code locally for guests to scan and join your network. WPA/WEP/open, hidden networks, PNG download and PDF print.",
    eyebrow: "Wi-Fi QR code generator",
    h1: "Generate a Wi-Fi QR code",
    lede: "Let guests join your Wi-Fi by scanning one code instead of typing a long password. The QR payload is built locally in your browser, rendered as SVG/PNG and can be printed on a single-color PNG or PDF.",
    steps: [
      "Enter the network name (SSID), password and encryption type (WPA/WEP or open).",
      "Adjust size, margin, error correction or colors; enable hidden network only if your SSID is hidden.",
      "Generate the code, preview the scan-ready QR image and download PNG or PDF for printing.",
    ],
    useCases: [
      {
        title: "Guest rooms and offices",
        body: "Print a small framed QR code so visitors do not need to spell out a complex password.",
      },
      {
        title: "Cafés and waiting rooms",
        body: "Generate a Wi-Fi QR for a guest network and regenerate it whenever you rotate the password.",
      },
      {
        title: "Home router cards",
        body: "Stick a QR on the fridge or router so family members connect from phones and tablets.",
      },
    ],
    detailsTitle: "Wi-Fi QR security and payload details",
    details: [
      "The QR encodes the standard WIFI:T:<encryption>;S:<SSID>;P:<password>; payload (plus hidden-network flag when enabled). Phones that support Wi-Fi QR scanning recognise it natively.",
      "The password is embedded in the QR pattern. Anyone who can scan or photograph the code can attempt to join the network, so treat a printed code like the password itself.",
      "Character escaping follows the QR Wi-Fi convention for semicolons, colons, commas and backslashes. Use WPA2/WPA3 networks; WEP and open networks are offered for compatibility but are not secure.",
      "QR generation and PDF export happen locally. The page has no network goroutine or upload step and does not store your password.",
    ],
    privacy:
      "Your SSID, password and generated QR image are processed entirely in the browser. Nothing is logged, uploaded or saved by ZappyKit.",
    faqs: [
      {
        q: "Is it safe to share a Wi-Fi QR code?",
        a: "Treat the printed code like your Wi-Fi password because it contains the password. Use a separate guest network and rotate the password if the code is shared publicly.",
      },
      {
        q: "Which encryption option should I choose?",
        a: "Choose WPA for modern WPA/WPA2/WPA3-Personal networks. Choose nopass only for open guest networks; avoid WEP except for legacy compatibility.",
      },
      {
        q: "Can I print the QR code?",
        a: "Yes. Download the PNG or generate a PDF page, then print at a comfortable size (at least 3–4 cm square) and test it with a phone before framing.",
      },
    ],
    relatedToolIds: ["generator_codes", "qr_generator", "generator_random"],
    relatedSlugs: [
      "monthly-loan-payment-calculator",
      "mortgage-payment-calculator",
    ],
  },
  {
    slug: "monthly-loan-payment-calculator",
    toolId: "universal_loan",
    preset: {
      currency: "USD",
      principal: 20000,
      annualRate: 7,
      years: 5,
      paymentsPerYear: 12,
      extraPayment: 0,
    },
    title: "Monthly Loan Payment Calculator — Free & Private",
    description:
      "Calculate a fixed-rate monthly loan payment, total interest and payoff schedule. Change principal, rate, term and extra payments.",
    eyebrow: "Loan payment calculator",
    h1: "Calculate a monthly loan payment",
    lede: "Estimate the monthly payment on a fixed-rate loan from the amount borrowed, annual interest rate and term. Adjust extra monthly payments to see how the payoff shortens and interest falls.",
    steps: [
      "Enter the loan amount, annual interest rate (APR-style nominal rate), term in years and payments per year (12 for monthly).",
      "Optionally add an extra monthly principal payment to compare interest savings.",
      "Review the monthly payment, total interest, total paid, payoff timeline and balance chart. Inputs stay on your device.",
    ],
    useCases: [
      {
        title: "Personal and debt-consolidation loans",
        body: "Compare monthly payments for different rates or terms before accepting an offer, and see how extra payments change total interest.",
      },
      {
        title: "Auto and equipment financing",
        body: "Estimate payment sensitivity to a 0.5% rate difference or a 12-month term change.",
      },
      {
        title: "Testing extra payments",
        body: "Add an extra monthly principal amount to see how many payments it cuts and how much interest it saves.",
      },
    ],
    detailsTitle: "Loan payment formula and assumptions",
    details: [
      "Fixed-rate payment formula: M = P × r × (1 + r)^n / ((1 + r)^n − 1), where P is principal, r is the periodic rate (annual rate ÷ payments per year) and n is the total number of payments. A zero interest rate uses P ÷ n.",
      "Results assume payments at the end of each period, a fixed rate for the full term, no origination fees, insurance or taxes unless you add them elsewhere, and no skipped payments.",
      "Currency selection changes labels and rounding only, not an exchange rate. Calculations use the shared finance engine with decimal-rounded monetary outputs.",
      "This is an educational estimate, not a loan offer, APR disclosure or financial advice. Lender rounding and fees can change the actual payment.",
    ],
    privacy:
      "All calculations run locally in your browser. Loan amounts, rates and balances are never uploaded and are not saved unless you explicitly save a scenario.",
    faqs: [
      {
        q: "What is the difference between interest rate and APR?",
        a: "The nominal interest rate drives the amortization formula here. APR also folds in certain lender fees under local regulations. Add fees separately when comparing offers.",
      },
      {
        q: "Why does a small extra payment save so much?",
        a: "Extra money goes directly to principal, reducing the balance on which later interest is charged. The payoff section shows the shortened term and lower total interest.",
      },
      {
        q: "Can I use this for a mortgage?",
        a: "Yes for the principal-and-interest portion, but use the dedicated mortgage payment calculator for property taxes, insurance, HOA and PMI.",
      },
    ],
    relatedToolIds: [
      "universal_loan",
      "personal_loan",
      "loan_amortization",
      "mortgage_calculator",
    ],
    relatedSlugs: ["mortgage-payment-calculator"],
  },
  {
    slug: "mortgage-payment-calculator",
    toolId: "mortgage_calculator",
    preset: {
      currency: "USD",
      price: 400000,
      downPayment: 80000,
      annualRate: 6.5,
      years: 30,
      annualPropertyTax: 4800,
      annualInsurance: 1800,
      monthlyHoa: 0,
      monthlyPmi: 0,
    },
    title: "Mortgage Payment Calculator — Principal, Interest & Costs",
    description:
      "Estimate a fixed-rate mortgage payment with principal, interest, property tax, insurance, HOA and PMI. Includes amortization and LTV.",
    eyebrow: "Mortgage payment calculator",
    h1: "Estimate a monthly mortgage payment",
    lede: "See more than principal and interest. Enter the home price, down payment, rate and term plus annual property tax, home insurance, HOA and PMI to estimate a realistic monthly housing cost.",
    steps: [
      "Enter the home price and down payment, then the annual interest rate and loan term.",
      "Add annual property tax and home insurance, plus monthly HOA and PMI if they apply.",
      "Review total monthly payment, principal-and-interest split, total interest, LTV ratio and the year-by-year balance.",
    ],
    useCases: [
      {
        title: "Budgeting before house hunting",
        body: "Estimate how taxes and insurance change the monthly cost beyond the advertised principal-and-interest payment.",
      },
      {
        title: "Comparing down payments",
        body: "Increase the down payment to see how it changes the loan amount, monthly payment, LTV and potentially PMI.",
      },
      {
        title: "Refinance or rate sensitivity",
        body: "Adjust the rate or term to understand payment differences before talking to a lender.",
      },
    ],
    detailsTitle: "Mortgage calculation assumptions",
    details: [
      "Principal and interest use the standard fixed-rate amortization formula M = P × r × (1 + r)^n / ((1 + r)^n − 1); property tax and insurance are annual amounts ÷ 12, and HOA/PMI are monthly inputs.",
      "PMI is calculated only if you enter a monthly PMI amount; automatic PMI removal at a specific LTV is not inferred because lender rules and home values vary.",
      "The result is an estimate, not a lender quote, Good Faith Estimate, tax advice or approval. Closing costs, prepaid escrow, HOA special assessments and insurance changes are not included.",
      "Currency selection only changes formatting and rounding. Payments assume monthly compounding and on-time payments with no extra principal.",
    ],
    privacy:
      "Calculations run locally in the browser. Home price, income, debts and rates are not uploaded or logged.",
    faqs: [
      {
        q: "Why is my monthly payment higher than the online quote?",
        a: "Your full payment includes property taxes, home insurance, HOA and possibly PMI, which some quotes show separately. Add each annual/monthly amount to match your lender's estimate.",
      },
      {
        q: "How is LTV calculated?",
        a: "Loan-to-value is the loan amount (price minus down payment) divided by the home price. A 20% down payment starts at 80% LTV.",
      },
      {
        q: "Does this account for extra payments?",
        a: "This calculator shows the standard monthly schedule. Use the mortgage overpayment calculator or universal loan calculator with extra payment for payoff acceleration.",
      },
    ],
    relatedToolIds: [
      "mortgage_calculator",
      "mortgage_overpayment",
      "mortgage_affordability",
      "universal_loan",
    ],
    relatedSlugs: ["monthly-loan-payment-calculator"],
  },
];

export const LANDING_PAGE_BY_SLUG = new Map(
  LANDING_PAGES.map((page) => [page.slug, page]),
);

export function getLandingPage(slug: string) {
  return LANDING_PAGE_BY_SLUG.get(slug);
}

export function getLandingPagesForTool(toolId: string) {
  return LANDING_PAGES.filter((page) => page.toolId === toolId);
}

export function landingPagePath(slug: string) {
  return `/${slug}`;
}

export function landingPageMetadata(slug: string) {
  const page = LANDING_PAGE_BY_SLUG.get(slug);
  if (!page) return {};
  const path = landingPagePath(page.slug);
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: path },
    openGraph: {
      title: `${page.title} | ZappyKit`,
      description: page.description,
      url: path,
      type: "website" as const,
      images: [
        {
          url: "/og-default.png",
          width: 1200,
          height: 630,
          alt: `${page.h1} — ZappyKit`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image" as const,
      title: `${page.title} | ZappyKit`,
      description: page.description,
      images: ["/og-default.png"],
    },
    robots: { index: true, follow: true },
  };
}
