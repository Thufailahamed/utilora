/** Group A: QR codes and barcodes. */
import {
  boolean,
  bytesToBase64,
  color,
  number,
  ok,
  optionalBoolean,
  optionalNumber,
  optionalSelect,
  optionalString,
  parseList,
  requireString,
  select,
  table,
  text,
  textarea,
  zipFiles,
} from "../core.ts";
import {
  calendarPayload,
  code128Modules,
  code39Modules,
  ean13Modules,
  emailPayload,
  locationPayload,
  renderBarcode,
  renderQr,
  smsPayload,
  upcaModules,
  vcardPayload,
  whatsappPayload,
  wifiPayload,
  type QrOptions,
} from "../codes.ts";
import type { GeneratorInput } from "../types.ts";
import {
  capabilityFactory,
  pngArtifact,
  svgArtifact,
  type CapabilityDraft,
} from "./shared.ts";

const cap = capabilityFactory("A", "generator_codes");

const qrFields = () => [
  number("size", "Size (px)", 320, 96, 2048),
  number("margin", "Quiet zone (modules)", 4, 0, 16),
  select(
    "errorCorrection",
    "Error correction",
    "M",
    ["L", "M", "Q", "H"],
    "H tolerates the most damage but stores less data.",
  ),
  color("foreground", "Foreground", "#111111"),
  color("background", "Background", "#ffffff"),
  boolean("exportPdf", "Also export PDF", false),
];

function qrOptions(input: GeneratorInput): QrOptions {
  return {
    size: optionalNumber(input, "size", 320, 96, 2048),
    margin: optionalNumber(input, "margin", 4, 0, 16),
    errorCorrection: optionalSelect(
      input,
      "errorCorrection",
      ["L", "M", "Q", "H"],
      "M",
    ) as "L" | "M" | "Q" | "H",
    foreground: optionalString(input, "foreground", "#111111"),
    background: optionalString(input, "background", "#ffffff"),
  };
}

async function qrOutput(
  payload: string,
  input: GeneratorInput,
  label: string,
  details: Record<string, string | number | boolean | null> = {},
  extraWarnings: string[] = [],
) {
  const options = qrOptions(input);
  const logo = optionalString(input, "logoDataUri", "", 400_000);
  const qr = await renderQr(payload, {
    ...options,
    ...(logo ? { logoDataUri: logo } : {}),
  });
  const warnings = [...extraWarnings];
  if (logo && options.errorCorrection !== "H")
    warnings.push(
      "Logos cover QR modules. Choose error correction H for the best chance of staying scannable.",
    );
  return ok(
    payload,
    "text",
    {
      type: label,
      payloadLength: payload.length,
      modules: qr.modules,
      version: qr.version,
      errorCorrection: qr.errorCorrection,
      hasLogo: Boolean(logo),
      ...details,
    },
    {
      preview: { kind: "svg", value: qr.svg },
      artifacts: [
        svgArtifact(`${label}-qr`, qr.svg),
        pngArtifact(`${label}-qr`, qr.pngBase64),
      ],
      warnings,
      assumptions: [
        "Always scan the exported code with your target phone before printing or publishing it.",
        "Shorten links and test contrast; very light foregrounds or tiny print sizes can stop scanners reading the code.",
      ],
    },
  );
}

const qrAssumptions = [
  "QR codes are generated locally; the encoded content is not uploaded.",
];

const universal: CapabilityDraft = {
  id: "qr_universal",
  label: "Universal QR Code Generator",
  description:
    "Encode any text or URL as a customisable QR code with colour, error correction and an optional centre logo.",
  keywords: ["qr", "code", "url", "logo", "custom"],
  fields: [
    text("content", "Text or URL", "https://utilora.com"),
    ...qrFields(),
    text(
      "logoDataUri",
      "Logo data URI (optional)",
      "",
      "A base64 PNG or JPEG data URI, shown in the centre of the SVG.",
    ),
  ],
  example: {
    content: "https://utilora.com",
    size: 320,
    errorCorrection: "H",
  },
  assumptions: qrAssumptions,
  formats: ["SVG", "PNG", "PDF", "TXT"],
  handler: (input) =>
    qrOutput(
      requireString(input, "content", "Content", 2500),
      input,
      "universal",
    ),
};

const website: CapabilityDraft = {
  id: "qr_website",
  label: "Website QR Code Generator",
  description: "Create a scannable QR code that opens a website URL.",
  keywords: ["qr", "website", "url", "link"],
  fields: [text("url", "Website URL", "https://utilora.com"), ...qrFields()],
  example: { url: "https://utilora.com" },
  assumptions: qrAssumptions,
  formats: ["SVG", "PNG", "PDF", "TXT"],
  handler: (input) => {
    const url = requireString(input, "url", "URL", 2000);
    if (!/^https?:\/\/\S+$/i.test(url))
      throw new Error("Enter a full URL beginning with http:// or https://.");
    return qrOutput(url, input, "website");
  },
};

const wifi: CapabilityDraft = {
  id: "qr_wifi",
  label: "Wi-Fi QR Code Generator",
  description:
    "Share a Wi-Fi network with a QR code that phones can join without typing the password.",
  keywords: ["qr", "wifi", "network", "password"],
  fields: [
    text("ssid", "Network name (SSID)", "Utilora Guest"),
    text("password", "Password", "change-me-123"),
    select("encryption", "Security", "WPA", ["WPA", "WEP", "nopass"]),
    boolean("hidden", "Hidden network", false),
    ...qrFields(),
  ],
  example: {
    ssid: "Utilora Guest",
    password: "change-me-123",
    encryption: "WPA",
  },
  assumptions: [
    "The Wi-Fi password is embedded in the QR code. Anyone who can scan it can join the network.",
    "WPA covers WPA/WPA2/WPA3 on almost all phones; WEP is legacy and insecure.",
  ],
  formats: ["SVG", "PNG", "PDF", "TXT"],
  handler: (input) => {
    const payload = wifiPayload(
      requireString(input, "ssid", "SSID", 100),
      optionalString(input, "password", "", 200),
      optionalSelect(input, "encryption", ["WPA", "WEP", "nopass"], "WPA"),
      optionalBoolean(input, "hidden", false),
    );
    return qrOutput(
      payload,
      input,
      "wifi",
      { encryption: optionalString(input, "encryption", "WPA") },
      ["Treat the QR image like the Wi-Fi password itself."],
    );
  },
};

const email: CapabilityDraft = {
  id: "qr_email",
  label: "Email QR Code Generator",
  description: "Open a pre-filled email with recipient, subject and body.",
  keywords: ["qr", "email", "mailto"],
  fields: [
    text("to", "To", "hello@example.com"),
    text("subject", "Subject", "Hello from a QR code"),
    textarea("body", "Body", "Hi there,", 3),
    ...qrFields(),
  ],
  example: { to: "hello@example.com", subject: "Hello from a QR code" },
  assumptions: qrAssumptions,
  formats: ["SVG", "PNG", "PDF", "TXT"],
  handler: (input) =>
    qrOutput(
      emailPayload(
        requireString(input, "to", "Recipient", 320),
        optionalString(input, "subject", "", 300),
        optionalString(input, "body", "", 1000),
      ),
      input,
      "email",
    ),
};

const sms: CapabilityDraft = {
  id: "qr_sms",
  label: "SMS QR Code Generator",
  description: "Start a text message to a number with a pre-filled message.",
  keywords: ["qr", "sms", "text", "phone"],
  fields: [
    text("phone", "Phone number", "+15550100"),
    text("message", "Message", "Hello from Utilora"),
    ...qrFields(),
  ],
  example: { phone: "+15550100", message: "Hello from Utilora" },
  assumptions: qrAssumptions,
  formats: ["SVG", "PNG", "PDF", "TXT"],
  handler: (input) =>
    qrOutput(
      smsPayload(
        requireString(input, "phone", "Phone number", 40),
        optionalString(input, "message", "", 500),
      ),
      input,
      "sms",
    ),
};

const whatsapp: CapabilityDraft = {
  id: "qr_whatsapp",
  label: "WhatsApp QR Code Generator",
  description: "Open a WhatsApp chat with a phone number and optional message.",
  keywords: ["qr", "whatsapp", "chat"],
  fields: [
    text("phone", "Phone (with country code)", "15550100"),
    text("message", "Message", "Hi! I found you via a QR code."),
    ...qrFields(),
  ],
  example: { phone: "15550100", message: "Hi! I found you via a QR code." },
  assumptions: [
    "WhatsApp and its mark are trademarks of Meta. This generator is not affiliated with WhatsApp.",
  ],
  formats: ["SVG", "PNG", "PDF", "TXT"],
  handler: (input) =>
    qrOutput(
      whatsappPayload(
        requireString(input, "phone", "Phone number", 40),
        optionalString(input, "message", "", 500),
      ),
      input,
      "whatsapp",
    ),
};

const vcard: CapabilityDraft = {
  id: "qr_vcard",
  label: "Contact vCard QR Code Generator",
  description: "Share contact details that phones can save to an address book.",
  keywords: ["qr", "vcard", "contact", "phone"],
  fields: [
    text("firstName", "First name", "Avery"),
    text("lastName", "Last name", "Okafor"),
    text("organization", "Organization", "Utilora"),
    text("title", "Job title", "Product designer"),
    text("phone", "Phone", "+15550100"),
    text("email", "Email", "avery@example.com"),
    text("website", "Website", "https://utilora.com"),
    text("street", "Street", "100 Harbor Lane"),
    text("city", "City", "Meadowbrook"),
    text("region", "Region", "CA"),
    text("postalCode", "Postal code", "90210"),
    text("country", "Country", "United States"),
    ...qrFields(),
  ],
  example: { firstName: "Avery", lastName: "Okafor", organization: "Utilora" },
  assumptions: qrAssumptions,
  formats: ["SVG", "PNG", "PDF", "VCF"],
  handler: (input) => {
    const payload = vcardPayload({
      firstName: optionalString(input, "firstName", "", 80),
      lastName: optionalString(input, "lastName", "", 80),
      organization: optionalString(input, "organization", "", 120),
      title: optionalString(input, "title", "", 120),
      phone: optionalString(input, "phone", "", 40),
      email: optionalString(input, "email", "", 120),
      website: optionalString(input, "website", "", 200),
      street: optionalString(input, "street", "", 120),
      city: optionalString(input, "city", "", 80),
      region: optionalString(input, "region", "", 80),
      postalCode: optionalString(input, "postalCode", "", 20),
      country: optionalString(input, "country", "", 80),
    });
    return qrOutput(payload, input, "contact");
  },
};

const location: CapabilityDraft = {
  id: "qr_location",
  label: "Location QR Code Generator",
  description: "Open map coordinates with an optional place label.",
  keywords: ["qr", "location", "map", "coordinates"],
  fields: [
    number("latitude", "Latitude", 40.7128, -90, 90),
    number("longitude", "Longitude", -74.006, -180, 180),
    text("label", "Label", "Harbor City"),
    ...qrFields(),
  ],
  example: { latitude: 40.7128, longitude: -74.006, label: "Harbor City" },
  assumptions: [
    "The geo: URI opens the device's default map app; exact behaviour varies by phone.",
  ],
  formats: ["SVG", "PNG", "PDF", "TXT"],
  handler: (input) =>
    qrOutput(
      locationPayload(
        optionalNumber(input, "latitude", 0, -90, 90),
        optionalNumber(input, "longitude", 0, -180, 180),
        optionalString(input, "label", "", 120),
      ),
      input,
      "location",
    ),
};

const calendar: CapabilityDraft = {
  id: "qr_calendar",
  label: "Calendar Event QR Code Generator",
  description: "Add a calendar event (iCalendar) by scanning a QR code.",
  keywords: ["qr", "calendar", "event", "ics"],
  fields: [
    text("title", "Event title", "Utilora product review"),
    text("start", "Starts (ISO date/time)", "2026-03-04T10:00:00"),
    text("end", "Ends (ISO date/time)", "2026-03-04T11:00:00"),
    text("eventLocation", "Location", "Remote"),
    textarea(
      "description",
      "Description",
      "Quarterly review of the generator toolkit.",
      2,
    ),
    ...qrFields(),
  ],
  example: {
    title: "Utilora product review",
    start: "2026-03-04T10:00:00",
    end: "2026-03-04T11:00:00",
  },
  assumptions: [
    "Times are interpreted in the device's local timezone when scanned.",
  ],
  formats: ["SVG", "PNG", "PDF", "ICS"],
  handler: (input) =>
    qrOutput(
      calendarPayload({
        title: requireString(input, "title", "Event title", 200),
        start: requireString(input, "start", "Start", 40),
        end: requireString(input, "end", "End", 40),
        location: optionalString(input, "eventLocation", "", 200),
        description: optionalString(input, "description", "", 1000),
      }),
      input,
      "calendar-event",
    ),
};

const plainText: CapabilityDraft = {
  id: "qr_text",
  label: "Text QR Code Generator",
  description: "Encode a note, code snippet or any plain text.",
  keywords: ["qr", "text", "note"],
  fields: [textarea("text", "Text", "Hello from Utilora", 3), ...qrFields()],
  example: { text: "Hello from Utilora" },
  assumptions: qrAssumptions,
  formats: ["SVG", "PNG", "PDF", "TXT"],
  handler: (input) =>
    qrOutput(requireString(input, "text", "Text", 2500), input, "text"),
};

const bulk: CapabilityDraft = {
  id: "qr_bulk",
  label: "Bulk QR Code Generator",
  description:
    "Encode one QR code per line and download every SVG together as a ZIP.",
  keywords: ["qr", "bulk", "batch", "zip"],
  fields: [
    textarea(
      "lines",
      "Contents (one per line)",
      "https://utilora.com\nhttps://utilora.com/tools\nhttps://utilora.com/agents",
      5,
    ),
    number("size", "Size (px)", 240, 96, 1024),
    select("errorCorrection", "Error correction", "M", ["L", "M", "Q", "H"]),
    color("foreground", "Foreground", "#111111"),
    color("background", "Background", "#ffffff"),
  ],
  example: {
    lines: "https://utilora.com\nhttps://utilora.com/tools",
    size: 240,
  },
  assumptions: ["Each line becomes one QR code. Empty lines are skipped."],
  formats: ["SVG", "ZIP", "TXT"],
  handler: async (input) => {
    const lines = parseList(
      requireString(input, "lines", "Contents", 20_000),
      20,
    );
    if (!lines.length) throw new Error("Add at least one line.");
    const options: QrOptions = {
      size: optionalNumber(input, "size", 240, 96, 1024),
      errorCorrection: optionalSelect(
        input,
        "errorCorrection",
        ["L", "M", "Q", "H"],
        "M",
      ) as "L" | "M" | "Q" | "H",
      foreground: optionalString(input, "foreground", "#111111"),
      background: optionalString(input, "background", "#ffffff"),
    };
    const results = [];
    for (const [index, line] of lines.entries()) {
      try {
        results.push({ line, qr: await renderQr(line, options) });
      } catch (error) {
        throw new Error(
          `Line ${index + 1}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    const files = results.map((entry, index) => ({
      name: `qr-${String(index + 1).padStart(2, "0")}.svg`,
      data: new TextEncoder().encode(entry.qr.svg),
    }));
    const zip = zipFiles(files);
    return ok(
      results.map((entry) => entry.line).join("\n"),
      "text",
      {
        type: "Bulk QR",
        codes: results.length,
        zipBytes: zip.length,
      },
      {
        table: table(
          ["#", "Content", "Modules", "Version"],
          results.map((entry, index) => [
            index + 1,
            entry.line,
            entry.qr.modules,
            entry.qr.version,
          ]),
        ),
        preview: { kind: "svg", value: results[0]!.qr.svg },
        artifacts: [
          ...results.map((entry, index) =>
            svgArtifact(
              `qr-${String(index + 1).padStart(2, "0")}`,
              entry.qr.svg,
            ),
          ),
          {
            name: "qr-codes.zip",
            mime: "application/zip",
            format: "zip",
            base64: bytesToBase64(zip),
          },
        ],
        warnings: [
          "Bulk QR output contains SVG files only; use a single QR generator for PNG.",
        ],
      },
    );
  },
};

function barcodeFields() {
  return [
    number("height", "Bar height (px)", 80, 24, 400),
    number("moduleWidth", "Module width (px)", 2, 1, 8),
    boolean("showText", "Show human-readable text", true),
    color("foreground", "Foreground", "#111111"),
    color("background", "Background", "#ffffff"),
    boolean("exportPdf", "Also export PDF", false),
  ];
}

function barcodeOutput(
  input: GeneratorInput,
  bits: string,
  label: string,
  type: string,
  extra: Record<string, string | number | boolean | null> = {},
) {
  const rendered = renderBarcode(bits, {
    height: optionalNumber(input, "height", 80, 24, 400),
    moduleWidth: optionalNumber(input, "moduleWidth", 2, 1, 8),
    showText: optionalBoolean(input, "showText", true),
    foreground: optionalString(input, "foreground", "#111111"),
    background: optionalString(input, "background", "#ffffff"),
    label,
  });
  return ok(
    label,
    type,
    {
      type,
      modules: rendered.moduleCount,
      ...extra,
    },
    {
      preview: { kind: "svg", value: rendered.svg },
      artifacts: [
        svgArtifact(`${type}-barcode`, rendered.svg),
        pngArtifact(`${type}-barcode`, rendered.pngBase64),
      ],
      assumptions: [
        "Retail barcodes need a GS1 company prefix. Generating an EAN-13/UPC-A pattern does not register a product or make it retail-compliant.",
      ],
    },
  );
}

const code128: CapabilityDraft = {
  id: "barcode_code128",
  label: "Code 128 Barcode Generator",
  description:
    "Encode printable ASCII as Code 128B with a verified check symbol.",
  keywords: ["barcode", "code128", "shipping", "inventory"],
  fields: [text("content", "Content", "UTILORA-2026"), ...barcodeFields()],
  example: { content: "UTILORA-2026" },
  assumptions: ["Code 128 has a built-in check symbol."],
  formats: ["SVG", "PNG", "PDF", "TXT"],
  handler: (input) => {
    const content = requireString(input, "content", "Content", 80);
    const { bits, checksum } = code128Modules(content);
    return barcodeOutput(input, bits, content, "code128", { checksum });
  },
};

const ean13: CapabilityDraft = {
  id: "barcode_ean13",
  label: "EAN-13 Barcode Generator",
  description:
    "Render an EAN-13 barcode and compute or verify its check digit.",
  keywords: ["barcode", "ean13", "retail", "product"],
  fields: [
    text("digits", "12 or 13 digits", "400638133393"),
    ...barcodeFields(),
  ],
  example: { digits: "400638133393" },
  assumptions: [
    "A valid check digit does not mean the number is assigned to a real product.",
  ],
  formats: ["SVG", "PNG", "PDF", "TXT"],
  handler: (input) => {
    const { bits, digits } = ean13Modules(
      requireString(input, "digits", "Digits", 20),
    );
    return barcodeOutput(input, bits, digits, "ean13", {
      checkDigit: Number(digits[12]),
    });
  },
};

const upca: CapabilityDraft = {
  id: "barcode_upca",
  label: "UPC-A Barcode Generator",
  description: "Render a UPC-A barcode and compute or verify its check digit.",
  keywords: ["barcode", "upca", "retail", "product"],
  fields: [
    text("digits", "11 or 12 digits", "03600029145"),
    ...barcodeFields(),
  ],
  example: { digits: "03600029145" },
  assumptions: [
    "UPC-A is used mainly in North America. A generated pattern is not an official GS1 product identifier.",
  ],
  formats: ["SVG", "PNG", "PDF", "TXT"],
  handler: (input) => {
    const { bits, digits } = upcaModules(
      requireString(input, "digits", "Digits", 20),
    );
    return barcodeOutput(input, bits, digits, "upca", {
      checkDigit: Number(digits[11]),
    });
  },
};

const code39: CapabilityDraft = {
  id: "barcode_code39",
  label: "Code 39 Barcode Generator",
  description: "Encode A–Z, digits and common symbols as Code 39.",
  keywords: ["barcode", "code39", "inventory", "assets"],
  fields: [text("content", "Content", "UTILORA-39"), ...barcodeFields()],
  example: { content: "UTILORA-39" },
  assumptions: [
    "Code 39 has no built-in check digit. The optional modulo-43 check character is shown for reference.",
  ],
  formats: ["SVG", "PNG", "PDF", "TXT"],
  handler: (input) => {
    const { bits, text, checksum } = code39Modules(
      requireString(input, "content", "Content", 60),
    );
    return barcodeOutput(input, bits, text, "code39", {
      checkCharacter: checksum,
    });
  },
};

export const CODES_CAPABILITIES: CapabilityDraft[] = [
  universal,
  website,
  wifi,
  email,
  sms,
  whatsapp,
  vcard,
  location,
  calendar,
  plainText,
  bulk,
  code128,
  ean13,
  upca,
  code39,
];

export const CODES_TOOL = cap;
