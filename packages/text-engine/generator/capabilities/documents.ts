/** Group F: business and document generators. */
import {
  boolean,
  color,
  number,
  ok,
  optionalBoolean,
  optionalNumber,
  optionalString,
  select,
  text,
  textarea,
} from "../core.ts";
import {
  businessCard,
  businessLetter,
  certificate,
  commercialDocument,
  assertCurrency,
  formatDate,
  meetingAgenda,
  meetingMinutes,
  parseLineItems,
  projectProposal,
  type CommercialDocumentInput,
} from "../documents.ts";
import type { GeneratorInput } from "../types.ts";
import { htmlArtifact, textArtifact, type CapabilityDraft } from "./shared.ts";

const COMPANY_DETAILS =
  "Utilora Studio\n100 Example Street\nMeadowbrook, CA 00000\nhello@example.com";
const CLIENT_DETAILS =
  "Northwind Labs\n200 Sample Avenue\nHarbor City, CA 00000\nbilling@example.com";

function commercialFields(
  overrides: {
    referenceLabel?: string;
    dueLabel?: string;
    itemsLabel?: string;
    extra?: ReturnType<typeof text>[];
  } = {},
) {
  return [
    text("companyName", "Your company", "Utilora Studio"),
    textarea("companyDetails", "Your details", COMPANY_DETAILS, 3),
    text("clientName", "Client name", "Northwind Labs"),
    textarea("clientDetails", "Client details", CLIENT_DETAILS, 3),
    text("documentNumber", "Document number", "INV-2026-001"),
    text("issueDate", "Issue date", "2026-03-01"),
    text("dueDate", overrides.dueLabel ?? "Due date", "2026-03-31"),
    text("currency", "Currency", "USD"),
    textarea(
      "items",
      overrides.itemsLabel ?? "Line items (description|qty|unit price)",
      "Design system audit|1|1200\nComponent library|3|450\nDocumentation|2|300",
      4,
    ),
    ...(overrides.extra ?? []),
    number("taxRate", "Tax rate (%)", 8, 0, 100),
    select("discountType", "Discount type", "percent", ["percent", "amount"]),
    number("discountValue", "Discount value", 0, 0, 1_000_000),
    number("shipping", "Shipping", 0, 0, 1_000_000),
    textarea("notes", "Notes", "Thank you for your business.", 2),
    textarea("terms", "Terms", "Payment due within 30 days.", 2),
    color("accentColor", "Accent colour", "#2f6f4f"),
    text(
      "logoDataUri",
      "Logo data URI (optional)",
      "",
      "A base64 PNG or JPEG data URI. Use the file picker in the workspace to load one.",
    ),
    select("template", "Template", "modern", ["classic", "modern", "minimal"]),
    select("pageSize", "Page size", "a4", ["a4", "letter"]),
    boolean("pageNumbers", "Add page numbers to PDF", false),
    boolean("draft", "Mark as draft", true),
    select("export", "Export", "html", ["html", "pdf"]),
  ];
}

function documentOutput(
  result: { html: string; text: string },
  name: string,
  details: Record<string, string | number | boolean | null>,
  exportFormat: string,
  extraArtifacts: {
    name: string;
    mime: string;
    format: string;
    text?: string;
    base64?: string;
  }[] = [],
) {
  return ok(
    result.text,
    "text",
    { ...details, exportFormat },
    {
      preview: { kind: "html", value: result.html },
      artifacts: [
        htmlArtifact(name, result.html),
        textArtifact(name, result.text),
        ...extraArtifacts,
      ],
      warnings:
        exportFormat === "pdf"
          ? [
              "PDF export is rendered by the generator tool runtime; this engine output is the printable HTML source.",
            ]
          : [],
      assumptions: [
        "This is a general document template, not legal, tax or accounting advice. Review it before issuing.",
        "Draft documents are clearly marked and remain editable; nothing is filed automatically.",
      ],
    },
  );
}

function commercial(
  kind: CommercialDocumentInput["kind"],
  name: string,
  exportFormat: string,
  input: GeneratorInput,
) {
  const result = commercialDocument({
    kind,
    companyName: optionalString(input, "companyName", "Utilora Studio", 120),
    companyDetails: optionalString(
      input,
      "companyDetails",
      COMPANY_DETAILS,
      2000,
    ),
    clientName: optionalString(input, "clientName", "Northwind Labs", 120),
    clientDetails: optionalString(input, "clientDetails", CLIENT_DETAILS, 2000),
    documentNumber: optionalString(input, "documentNumber", "INV-2026-001", 60),
    issueDate: optionalString(input, "issueDate", "2026-03-01", 40),
    dueDate: optionalString(input, "dueDate", "2026-03-31", 40),
    currency: assertCurrency(optionalString(input, "currency", "USD", 3)),
    items: optionalString(input, "items", "Design system audit|1|1200", 20_000),
    taxRate: optionalNumber(input, "taxRate", 8, 0, 100),
    discountType: optionalString(input, "discountType", "percent") as
      "percent" | "amount",
    discountValue: optionalNumber(input, "discountValue", 0, 0, 1_000_000),
    shipping: optionalNumber(input, "shipping", 0, 0, 1_000_000),
    notes: optionalString(input, "notes", "", 2000),
    terms: optionalString(input, "terms", "", 2000),
    reference: optionalString(input, "reference", "", 120),
    accentColor: optionalString(input, "accentColor", "#2f6f4f", 20),
    pageSize:
      optionalString(input, "pageSize", "a4") === "letter" ? "letter" : "a4",
    draft: optionalBoolean(input, "draft", true),
    template: optionalString(input, "template", "modern") as
      "classic" | "modern" | "minimal",
  });
  return documentOutput(
    result,
    name,
    {
      currency: optionalString(input, "currency", "USD", 3),
      subtotal: result.totals.subtotal,
      discount: result.totals.discount,
      tax: result.totals.tax,
      shipping: result.totals.shipping,
      total: result.totals.total,
      lineItems: result.items.length,
    },
    exportFormat,
    [
      {
        name: `${name}.json`,
        mime: "application/json",
        format: "json",
        text: JSON.stringify(
          { items: result.items, totals: result.totals },
          null,
          2,
        ),
      },
    ],
  );
}

function commercialCapability(
  id: string,
  label: string,
  description: string,
  keywords: string[],
  kind: CommercialDocumentInput["kind"],
  numberValue: string,
): CapabilityDraft {
  return {
    id,
    label,
    description,
    keywords,
    fields: commercialFields({
      referenceLabel: "Reference",
      dueLabel:
        kind === "purchase-order" || kind === "delivery-note"
          ? "Delivery date"
          : "Due date",
      extra: [text("reference", "Reference", numberValue)],
    }),
    example: {
      documentNumber: numberValue,
      items: "Design system audit|1|1200\nComponent library|3|450",
    },
    assumptions: [
      "Tax rates and totals are arithmetic on your inputs. Local tax rules differ and are not applied automatically.",
    ],
    formats: ["HTML", "PDF", "JSON", "TXT"],
    handler: (input) =>
      commercial(kind, id, optionalString(input, "export", "html"), input),
  };
}

const invoice = commercialCapability(
  "invoice",
  "Invoice Generator",
  "Create a professional invoice with line items, discounts, tax and totals.",
  ["invoice", "billing", "document", "pdf"],
  "invoice",
  "INV-2026-001",
);
const quotation = commercialCapability(
  "quotation",
  "Quotation Generator",
  "Prepare a quotation with pricing, terms and a validity date.",
  ["quote", "quotation", "sales", "pdf"],
  "quotation",
  "QUO-2026-014",
);
const receipt = commercialCapability(
  "receipt",
  "Receipt Generator",
  "Issue a receipt with line items, tax and a paid total.",
  ["receipt", "payment", "document"],
  "receipt",
  "RCP-2026-021",
);
const purchaseOrder = commercialCapability(
  "purchase_order",
  "Purchase Order Generator",
  "Create a purchase order with supplier details and line items.",
  ["purchase order", "procurement", "supplier"],
  "purchase-order",
  "PO-2026-007",
);
const deliveryNote = commercialCapability(
  "delivery_note",
  "Delivery Note Generator",
  "Generate a delivery note listing shipped items.",
  ["delivery", "shipping", "note"],
  "delivery-note",
  "DN-2026-031",
);
const packingSlip = commercialCapability(
  "packing_slip",
  "Packing Slip Generator",
  "Include a packing slip with package contents and quantities.",
  ["packing slip", "shipping", "warehouse"],
  "packing-slip",
  "PS-2026-044",
);
const proforma = commercialCapability(
  "proforma_invoice",
  "Proforma Invoice Generator",
  "Draft a proforma invoice before goods or services are supplied.",
  ["proforma", "invoice", "document"],
  "proforma-invoice",
  "PRO-2026-003",
);
const creditNote = commercialCapability(
  "credit_note",
  "Credit Note Generator",
  "Create a credit note referencing an original invoice.",
  ["credit note", "refund", "accounting"],
  "credit-note",
  "CN-2026-002",
);
const debitNote = commercialCapability(
  "debit_note",
  "Debit Note Generator",
  "Create a debit note for additional charges.",
  ["debit note", "accounting", "charges"],
  "debit-note",
  "DN-2026-002",
);

const letter: CapabilityDraft = {
  id: "business_letter",
  label: "Business Letter Generator",
  description:
    "Write a formatted business letter with sender, recipient and signature blocks.",
  keywords: ["letter", "business", "document"],
  fields: [
    text("senderName", "Sender name", "Avery Okafor"),
    textarea(
      "senderDetails",
      "Sender details",
      "Utilora Studio\n100 Example Street\nMeadowbrook, CA 00000",
      3,
    ),
    text("recipientName", "Recipient name", "Jordan Bennett"),
    textarea(
      "recipientDetails",
      "Recipient details",
      "Northwind Labs\n200 Sample Avenue\nHarbor City, CA 00000",
      3,
    ),
    text("date", "Date", "2026-03-01"),
    text("subject", "Subject", "Partnership proposal"),
    text("salutation", "Salutation", "Dear Jordan"),
    textarea(
      "body",
      "Letter body",
      "Thank you for taking the time to review our proposal.\n\nWe would like to explore a partnership around the Utilora generator platform. The attached outline covers scope, timeline and investment.\n\nPlease let us know a good time to talk.",
      7,
    ),
    text("closing", "Closing", "Sincerely"),
    text("signature", "Signature name", "Avery Okafor"),
    color("accentColor", "Accent colour", "#2f6f4f"),
    text(
      "logoDataUri",
      "Logo data URI (optional)",
      "",
      "A base64 PNG or JPEG data URI. Use the file picker in the workspace to load one.",
    ),
    select("template", "Template", "modern", ["classic", "modern", "minimal"]),
    select("pageSize", "Page size", "a4", ["a4", "letter"]),
    select("export", "Export", "html", ["html", "pdf"]),
  ],
  example: { subject: "Partnership proposal" },
  assumptions: [
    "A business letter template only; review tone and legal statements before sending.",
  ],
  formats: ["HTML", "PDF", "TXT"],
  handler: (input) => {
    const result = businessLetter({
      senderName: optionalString(input, "senderName", "Avery Okafor", 120),
      senderDetails: optionalString(input, "senderDetails", "", 1000),
      recipientName: optionalString(input, "recipientName", "", 120),
      recipientDetails: optionalString(input, "recipientDetails", "", 1000),
      date: optionalString(input, "date", "2026-03-01", 40),
      subject: optionalString(input, "subject", "Partnership proposal", 200),
      salutation: optionalString(input, "salutation", "Dear Jordan", 120),
      body: optionalString(input, "body", "", 10_000),
      closing: optionalString(input, "closing", "Sincerely", 60),
      signature: optionalString(input, "signature", "", 120),
      accentColor: optionalString(input, "accentColor", "#2f6f4f", 20),
      pageSize:
        optionalString(input, "pageSize", "a4") === "letter" ? "letter" : "a4",
      template: optionalString(input, "template", "modern") as
        "classic" | "modern" | "minimal",
    });
    return documentOutput(
      result,
      "business-letter",
      { date: formatDate(optionalString(input, "date", "2026-03-01", 40)) },
      optionalString(input, "export", "html"),
    );
  },
};

const agenda: CapabilityDraft = {
  id: "meeting_agenda",
  label: "Meeting Agenda Generator",
  description: "Lay out a timed meeting agenda with owners and attendees.",
  keywords: ["meeting", "agenda", "productivity"],
  fields: [
    text("title", "Meeting title", "Weekly product review"),
    text("date", "Date", "2026-03-04"),
    text("startTime", "Start time", "10:00"),
    text("endTime", "End time", "11:00"),
    text("location", "Location", "Room 4 / video call"),
    text("facilitator", "Facilitator", "Avery Okafor"),
    textarea("attendees", "Attendees", "Avery, Jordan, Sam, Riley", 2),
    textarea(
      "items",
      "Items (topic|minutes|owner)",
      "Roadmap review|20|Avery\nGenerator demo|25|Jordan\nOpen questions|10|Sam",
      4,
    ),
    textarea(
      "notes",
      "Preparation notes",
      "Read the handoff doc before the meeting.",
      2,
    ),
    color("accentColor", "Accent colour", "#2f6f4f"),
  ],
  example: { title: "Weekly product review" },
  assumptions: ["Planned minutes are estimates, not a calendar booking."],
  formats: ["HTML", "TXT"],
  handler: (input) => {
    const result = meetingAgenda({
      title: optionalString(input, "title", "Weekly product review", 160),
      date: optionalString(input, "date", "2026-03-04", 40),
      startTime: optionalString(input, "startTime", "10:00", 10),
      endTime: optionalString(input, "endTime", "11:00", 10),
      location: optionalString(input, "location", "", 160),
      facilitator: optionalString(input, "facilitator", "", 120),
      attendees: optionalString(input, "attendees", "", 500),
      items: optionalString(input, "items", "Roadmap review|20|Avery", 5000),
      notes: optionalString(input, "notes", "", 2000),
      accentColor: optionalString(input, "accentColor", "#2f6f4f", 20),
    });
    return documentOutput(result, "meeting-agenda", {}, "html");
  },
};

const minutes: CapabilityDraft = {
  id: "meeting_minutes",
  label: "Meeting Minutes Template Generator",
  description: "Record decisions, discussion and action items from a meeting.",
  keywords: ["meeting", "minutes", "notes", "productivity"],
  fields: [
    text("title", "Meeting title", "Weekly product review"),
    text("date", "Date", "2026-03-04"),
    text("attendees", "Attendees", "Avery, Jordan, Sam"),
    text("absent", "Absent", "Riley"),
    textarea(
      "discussion",
      "Discussion",
      "Reviewed the generator roadmap and the QR barcode workstream.",
      4,
    ),
    textarea(
      "decisions",
      "Decisions",
      "Ship the generator workspace behind the existing route pattern.\nKeep network generators local-only.",
      3,
    ),
    textarea(
      "actions",
      "Action items (action|owner|due)",
      "Draft release notes|Avery|2026-03-06\nReview invoice template|Jordan|2026-03-09",
      3,
    ),
    color("accentColor", "Accent colour", "#2f6f4f"),
  ],
  example: { title: "Weekly product review" },
  assumptions: ["Minutes are a draft record and need approval by attendees."],
  formats: ["HTML", "TXT"],
  handler: (input) => {
    const result = meetingMinutes({
      title: optionalString(input, "title", "Weekly product review", 160),
      date: optionalString(input, "date", "2026-03-04", 40),
      attendees: optionalString(input, "attendees", "", 500),
      absent: optionalString(input, "absent", "", 300),
      decisions: optionalString(input, "decisions", "", 5000),
      actions: optionalString(input, "actions", "", 5000),
      discussion: optionalString(input, "discussion", "", 5000),
      accentColor: optionalString(input, "accentColor", "#2f6f4f", 20),
    });
    return documentOutput(result, "meeting-minutes", {}, "html");
  },
};

const proposal: CapabilityDraft = {
  id: "project_proposal",
  label: "Project Proposal Generator",
  description:
    "Assemble a client proposal with scope, deliverables, timeline and investment.",
  keywords: ["proposal", "project", "client", "document"],
  fields: [
    text("client", "Client", "Northwind Labs"),
    text("project", "Project", "Generator platform rollout"),
    textarea(
      "background",
      "Background",
      "Northwind needs a consistent way to generate test data, documents and design assets.",
      3,
    ),
    textarea(
      "scope",
      "Scope",
      "Design and build a generator workspace, a shared engine and API/MCP exposure for approved operations.",
      3,
    ),
    textarea(
      "deliverables",
      "Deliverables (one per line)",
      "Generator engine and catalog\nWeb workspace and toolbox\nAPI, MCP, SDK and CLI integration",
      4,
    ),
    textarea(
      "phases",
      "Timeline (phase|duration|notes)",
      "Discovery|1 week|Requirements and audits\nBuild|4 weeks|Engine and UI\nLaunch|1 week|Docs and verification",
      3,
    ),
    text("investment", "Investment amount", "12000"),
    text("currency", "Currency", "USD"),
    text("validUntil", "Valid until", "2026-04-01"),
    color("accentColor", "Accent colour", "#2f6f4f"),
    select("export", "Export", "html", ["html", "pdf"]),
  ],
  example: { client: "Northwind Labs", project: "Generator platform rollout" },
  assumptions: [
    "Commercial proposal only; it is not a contract until signed by both parties.",
  ],
  formats: ["HTML", "PDF", "TXT"],
  handler: (input) => {
    const result = projectProposal({
      client: optionalString(input, "client", "Northwind Labs", 160),
      project: optionalString(
        input,
        "project",
        "Generator platform rollout",
        200,
      ),
      background: optionalString(input, "background", "", 5000),
      scope: optionalString(input, "scope", "", 5000),
      deliverables: optionalString(input, "deliverables", "", 5000),
      phases: optionalString(input, "phases", "", 5000),
      investment: optionalString(input, "investment", "0", 30),
      currency: assertCurrency(optionalString(input, "currency", "USD", 3)),
      validUntil: optionalString(input, "validUntil", "2026-04-01", 40),
      accentColor: optionalString(input, "accentColor", "#2f6f4f", 20),
    });
    return documentOutput(
      result,
      "project-proposal",
      {},
      optionalString(input, "export", "html"),
    );
  },
};

const certificateCapability: CapabilityDraft = {
  id: "certificate",
  label: "Certificate Generator",
  description: "Create a printable certificate of achievement.",
  keywords: ["certificate", "award", "education", "document"],
  fields: [
    text("recipient", "Recipient", "Avery Okafor"),
    text(
      "achievement",
      "Achievement",
      "Completed the Utilora Developer Toolkit course with distinction.",
    ),
    text("issuer", "Issuer", "Utilora Academy"),
    text("signer", "Signer", "Jordan Bennett, Director"),
    text("date", "Date", "2026-03-04"),
    select("template", "Template", "formal", ["formal", "modern", "playful"]),
    select("orientation", "Orientation", "landscape", [
      "landscape",
      "portrait",
    ]),
    color("accentColor", "Accent colour", "#2f6f4f"),
    select("export", "Export", "html", ["html", "pdf"]),
  ],
  example: { recipient: "Avery Okafor" },
  assumptions: [
    "A decorative certificate only; it has no formal accreditation.",
  ],
  formats: ["HTML", "PDF", "TXT"],
  handler: (input) => {
    const result = certificate({
      recipient: optionalString(input, "recipient", "Avery Okafor", 160),
      achievement: optionalString(input, "achievement", "", 500),
      issuer: optionalString(input, "issuer", "Utilora Academy", 160),
      signer: optionalString(input, "signer", "", 160),
      date: optionalString(input, "date", "2026-03-04", 40),
      template: optionalString(input, "template", "formal") as
        "formal" | "modern" | "playful",
      orientation:
        optionalString(input, "orientation", "landscape") === "portrait"
          ? "portrait"
          : "landscape",
      accentColor: optionalString(input, "accentColor", "#2f6f4f", 20),
    });
    return documentOutput(
      result,
      "certificate",
      {},
      optionalString(input, "export", "html"),
    );
  },
};

const card: CapabilityDraft = {
  id: "business_card",
  label: "Business Card Generator",
  description: "Design a printable business card in three layouts.",
  keywords: ["business card", "brand", "print", "design"],
  fields: [
    text("name", "Name", "Avery Okafor"),
    text("title", "Title", "Product Designer"),
    text("company", "Company", "Utilora"),
    text("email", "Email", "avery@example.com"),
    text("phone", "Phone", "+1 555-0100"),
    text("website", "Website", "https://utilora.com"),
    text("address", "Address", "Meadowbrook, CA"),
    color("accentColor", "Accent colour", "#d3fa72"),
    color("background", "Card background", "#111318"),
    select("layout", "Layout", "modern", ["classic", "modern", "minimal"]),
  ],
  example: { name: "Avery Okafor", layout: "modern" },
  assumptions: [
    "Print at 3.5 × 2 inches; check bleed and colour with your printer.",
  ],
  formats: ["HTML", "TXT"],
  handler: (input) => {
    const result = businessCard({
      name: optionalString(input, "name", "Avery Okafor", 120),
      title: optionalString(input, "title", "", 120),
      company: optionalString(input, "company", "Utilora", 120),
      email: optionalString(input, "email", "", 120),
      phone: optionalString(input, "phone", "", 60),
      website: optionalString(input, "website", "", 200),
      address: optionalString(input, "address", "", 200),
      accentColor: optionalString(input, "accentColor", "#d3fa72", 20),
      layout: optionalString(input, "layout", "modern") as
        "classic" | "modern" | "minimal",
      background: optionalString(input, "background", "#111318", 20),
    });
    return documentOutput(result, "business-card", {}, "html");
  },
};

export const DOCUMENT_CAPABILITIES: CapabilityDraft[] = [
  invoice,
  quotation,
  receipt,
  purchaseOrder,
  deliveryNote,
  packingSlip,
  proforma,
  creditNote,
  debitNote,
  letter,
  agenda,
  minutes,
  proposal,
  certificateCapability,
  card,
];

export { formatDate, parseLineItems };
