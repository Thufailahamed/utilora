/** Document data models and print-ready HTML for Phase 9. */
import { escapeHtml, parseRows } from "./core.ts";

export type LineItem = {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
};

export function parseLineItems(value: string): LineItem[] {
  const rows = parseRows(value, 100);
  if (!rows.length) throw new Error("Add at least one line item.");
  return rows.map((row, index) => {
    const [description, quantity, unitPrice] = row;
    if (!description) throw new Error(`Line ${index + 1} needs a description.`);
    if (quantity === undefined || unitPrice === undefined)
      throw new Error(
        `Line ${index + 1} needs a quantity and unit price (description|qty|unit price).`,
      );
    const qty = Number(quantity);
    const price = Number(unitPrice);
    if (!Number.isFinite(qty) || qty <= 0 || qty > 100_000)
      throw new Error(`Line ${index + 1} quantity must be a positive number.`);
    if (!Number.isFinite(price) || price < 0)
      throw new Error(`Line ${index + 1} unit price must be zero or more.`);
    return {
      description,
      quantity: qty,
      unitPrice: price,
      amount: roundMoney(qty * price),
    };
  });
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(value: number, currency: string): string {
  const code = currency.toUpperCase();
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${code} ${value.toFixed(2)}`;
  }
}

export function assertCurrency(value: string): string {
  const code = value.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code))
    throw new Error("Currency must be a three-letter ISO code such as USD.");
  return code;
}

export type Totals = {
  subtotal: number;
  discount: number;
  taxable: number;
  tax: number;
  shipping: number;
  total: number;
};

export function computeTotals(
  items: readonly LineItem[],
  options: {
    taxRate?: number;
    discountType?: "percent" | "amount";
    discountValue?: number;
    shipping?: number;
  } = {},
): Totals {
  const subtotal = roundMoney(
    items.reduce((sum, item) => sum + item.amount, 0),
  );
  const discountValue = options.discountValue ?? 0;
  if (discountValue < 0) throw new Error("Discount cannot be negative.");
  if (options.discountType === "percent" && discountValue > 100)
    throw new Error("A percentage discount cannot exceed 100%.");
  const discount = roundMoney(
    options.discountType === "percent"
      ? (subtotal * discountValue) / 100
      : Math.min(discountValue, subtotal),
  );
  const taxable = roundMoney(subtotal - discount);
  const taxRate = options.taxRate ?? 0;
  if (taxRate < 0 || taxRate > 100) throw new Error("Tax rate must be 0–100%.");
  const tax = roundMoney((taxable * taxRate) / 100);
  const shipping = roundMoney(options.shipping ?? 0);
  if (shipping < 0) throw new Error("Shipping cannot be negative.");
  return {
    subtotal,
    discount,
    taxable,
    tax,
    shipping,
    total: roundMoney(taxable + tax + shipping),
  };
}

export function formatDate(value: string): string {
  if (!value.trim()) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error(`Invalid date "${value}".`);
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

const BASE_CSS = `
    * { box-sizing: border-box; }
    body { margin: 0; background: #ececec; color: #16181d; font: 14px/1.5 "Helvetica Neue", Arial, sans-serif; }
    .page { width: 210mm; min-height: 297mm; margin: 16px auto; background: #fff; padding: 18mm;
      box-shadow: 0 8px 30px rgba(15, 18, 25, 0.16); position: relative; }
    .page.letter { width: 216mm; min-height: 279mm; }
    .accent { color: var(--accent, #2f6f4f); }
    .accent-bar { height: 6px; background: var(--accent, #2f6f4f); border-radius: 3px; margin-bottom: 22px; }
    header { display: flex; justify-content: space-between; gap: 24px; align-items: flex-start; }
    h1 { font-size: 30px; letter-spacing: -0.02em; margin: 0 0 4px; }
    h2 { font-size: 15px; margin: 0 0 6px; text-transform: uppercase; letter-spacing: 0.08em; }
    .muted { color: #5c6270; }
    .badge { display: inline-block; border: 1px solid currentColor; border-radius: 999px;
      padding: 3px 10px; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; }
    .meta { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; margin: 26px 0; }
    .meta > div { background: #f6f7f8; border-radius: 10px; padding: 12px 14px; }
    .meta strong { display: block; font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; color: #6b7280; margin-bottom: 2px; }
    table { width: 100%; border-collapse: collapse; margin: 12px 0 18px; }
    th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.07em;
      border-bottom: 2px solid #16181d; padding: 8px 6px; }
    td { padding: 8px 6px; border-bottom: 1px solid #e4e6ea; vertical-align: top; }
    td.num, th.num { text-align: right; white-space: nowrap; }
    .totals { margin-left: auto; width: min(320px, 100%); }
    .totals div { display: flex; justify-content: space-between; padding: 5px 0; }
    .totals .grand { border-top: 2px solid #16181d; margin-top: 6px; padding-top: 10px;
      font-size: 18px; font-weight: 700; }
    .notes { margin-top: 24px; display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
    .notes > div { border-top: 1px solid #d8dbe0; padding-top: 10px; }
    footer { position: absolute; left: 18mm; right: 18mm; bottom: 12mm; display: flex;
      justify-content: space-between; font-size: 11px; color: #7a808c; border-top: 1px solid #e4e6ea; padding-top: 8px; }
    .draft { position: absolute; inset: 25% 10%; display: grid; place-items: center;
      transform: rotate(-24deg); font-size: 72px; letter-spacing: 0.1em; color: rgba(180, 40, 40, 0.12);
      border: 8px solid rgba(180, 40, 40, 0.12); border-radius: 18px; pointer-events: none; }
    @media print {
      body { background: #fff; }
      .page { box-shadow: none; margin: 0; width: auto; min-height: auto; }
      @page { size: A4; margin: 0; }
    }
    @media (max-width: 720px) { .page { width: 100%; min-height: 0; padding: 22px; } .meta, .notes { grid-template-columns: 1fr; } }
`;

export function htmlDocument(options: {
  title: string;
  body: string;
  accent?: string;
  pageSize?: "a4" | "letter";
  draft?: boolean;
  footer?: string;
  extraCss?: string;
}): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(options.title)}</title>
<style>${BASE_CSS}${options.extraCss ?? ""}</style>
</head>
<body style="--accent:${escapeHtml(options.accent ?? "#2f6f4f")}">
<main class="page${options.pageSize === "letter" ? " letter" : ""}">
${options.body}
${options.draft ? '<div class="draft">DRAFT</div>' : ""}
<footer><span>${escapeHtml(options.footer ?? "Generated locally with Utilora")}</span><span>${escapeHtml(options.title)}</span></footer>
</main>
</body>
</html>`;
}

export type CommercialDocumentInput = {
  kind:
    | "invoice"
    | "quotation"
    | "receipt"
    | "purchase-order"
    | "delivery-note"
    | "packing-slip"
    | "proforma-invoice"
    | "credit-note"
    | "debit-note";
  companyName: string;
  companyDetails: string;
  clientName: string;
  clientDetails: string;
  documentNumber: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  items: string;
  taxRate: number;
  discountType: "percent" | "amount";
  discountValue: number;
  shipping: number;
  notes: string;
  terms: string;
  reference: string;
  accentColor: string;
  pageSize: "a4" | "letter";
  draft: boolean;
  template?: "classic" | "modern" | "minimal";
  logoDataUri?: string;
};

const KIND_LABELS: Record<
  CommercialDocumentInput["kind"],
  {
    title: string;
    party: string;
    client: string;
    dateLabel: string;
    reference: string;
  }
> = {
  invoice: {
    title: "Invoice",
    party: "From",
    client: "Bill to",
    dateLabel: "Due date",
    reference: "Purchase order",
  },
  quotation: {
    title: "Quotation",
    party: "From",
    client: "Prepared for",
    dateLabel: "Valid until",
    reference: "Reference",
  },
  receipt: {
    title: "Receipt",
    party: "From",
    client: "Received from",
    dateLabel: "Paid on",
    reference: "Payment reference",
  },
  "purchase-order": {
    title: "Purchase order",
    party: "Buyer",
    client: "Supplier",
    dateLabel: "Delivery date",
    reference: "Requisition",
  },
  "delivery-note": {
    title: "Delivery note",
    party: "From",
    client: "Deliver to",
    dateLabel: "Delivery date",
    reference: "Order reference",
  },
  "packing-slip": {
    title: "Packing slip",
    party: "From",
    client: "Ship to",
    dateLabel: "Ship date",
    reference: "Order reference",
  },
  "proforma-invoice": {
    title: "Proforma invoice",
    party: "From",
    client: "Bill to",
    dateLabel: "Valid until",
    reference: "Reference",
  },
  "credit-note": {
    title: "Credit note",
    party: "From",
    client: "Credit to",
    dateLabel: "Issued",
    reference: "Original invoice",
  },
  "debit-note": {
    title: "Debit note",
    party: "From",
    client: "Charged to",
    dateLabel: "Issued",
    reference: "Original invoice",
  },
};

export function commercialDocument(input: CommercialDocumentInput): {
  html: string;
  totals: Totals;
  items: LineItem[];
  text: string;
} {
  const labels = KIND_LABELS[input.kind];
  const items = parseLineItems(input.items);
  const currency = assertCurrency(input.currency);
  const totals = computeTotals(items, {
    taxRate: input.taxRate,
    discountType: input.discountType,
    discountValue: input.discountValue,
    shipping: input.shipping,
  });
  const money = (value: number) => formatMoney(value, currency);
  const logo = input.logoDataUri?.trim() ?? "";
  if (logo && !/^data:image\/(png|jpeg);base64,[a-z0-9+/=\s]+$/i.test(logo))
    throw new Error("The document logo must be a base64 PNG or JPEG data URI.");
  if (logo.length > 400_000)
    throw new Error("The document logo is limited to 400,000 characters.");
  const party = (title: string, name: string, details: string) =>
    `<div><h2>${escapeHtml(title)}</h2><strong>${escapeHtml(name || "—")}</strong><br><span class="muted">${escapeHtml(details).replaceAll("\n", "<br>")}</span></div>`;
  const body = [
    input.template === "minimal" ? "" : '<div class="accent-bar"></div>',
    "<header>",
    `  <div><h1>${escapeHtml(labels.title)}</h1><span class="badge">${escapeHtml(input.documentNumber || "Draft")}</span></div>`,
    `  <div style="text-align:right">${logo ? `<img src="${escapeHtml(logo)}" alt="" style="max-height:64px;max-width:180px;object-fit:contain;margin-bottom:8px">` : ""}<strong style="font-size:18px">${escapeHtml(input.companyName)}</strong><div class="muted">${escapeHtml(input.companyDetails).replaceAll("\n", "<br>")}</div></div>`,
    "</header>",
    '<div class="meta">',
    party(labels.party, input.companyName, input.companyDetails),
    party(labels.client, input.clientName, input.clientDetails),
    `  <div><strong>Issue date</strong>${escapeHtml(formatDate(input.issueDate))}</div>`,
    `  <div><strong>${escapeHtml(labels.dateLabel)}</strong>${escapeHtml(formatDate(input.dueDate))}</div>`,
    input.reference
      ? `  <div><strong>${escapeHtml(labels.reference)}</strong>${escapeHtml(input.reference)}</div>`
      : "",
    `  <div><strong>Currency</strong>${escapeHtml(currency)}</div>`,
    "</div>",
    "<table>",
    `  <thead><tr><th>Description</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Amount</th></tr></thead>`,
    "  <tbody>",
    ...items.map(
      (item) =>
        `    <tr><td>${escapeHtml(item.description)}</td><td class="num">${item.quantity}</td><td class="num">${money(item.unitPrice)}</td><td class="num">${money(item.amount)}</td></tr>`,
    ),
    "  </tbody>",
    "</table>",
    '<div class="totals">',
    `  <div><span>Subtotal</span><span>${money(totals.subtotal)}</span></div>`,
    totals.discount
      ? `  <div><span>Discount${input.discountType === "percent" ? ` (${input.discountValue}%)` : ""}</span><span>−${money(totals.discount)}</span></div>`
      : "",
    totals.tax
      ? `  <div><span>Tax (${input.taxRate}%)</span><span>${money(totals.tax)}</span></div>`
      : "",
    totals.shipping
      ? `  <div><span>Shipping</span><span>${money(totals.shipping)}</span></div>`
      : "",
    `  <div class="grand"><span>Total</span><span>${money(totals.total)}</span></div>`,
    "</div>",
    '<div class="notes">',
    input.notes
      ? `  <div><h2>Notes</h2><p>${escapeHtml(input.notes).replaceAll("\n", "<br>")}</p></div>`
      : "<div></div>",
    input.terms
      ? `  <div><h2>Terms</h2><p>${escapeHtml(input.terms).replaceAll("\n", "<br>")}</p></div>`
      : "",
    "</div>",
  ]
    .filter(Boolean)
    .join("\n");
  const extraCss =
    input.template === "classic"
      ? 'h1, h2 { font-family: Georgia, "Times New Roman", serif; } header { border-bottom: 3px double #16181d; padding-bottom: 12px; } th { border-bottom-width: 1px; }'
      : input.template === "minimal"
        ? "header { border-bottom: 1px solid #d8dbe0; padding-bottom: 10px; } th { border-bottom: 1px solid #16181d; } .meta > div { background: transparent; border: 1px solid #e4e6ea; }"
        : "";
  const html = htmlDocument({
    title: `${labels.title} ${input.documentNumber}`.trim(),
    body,
    accent: input.accentColor,
    pageSize: input.pageSize,
    draft: input.draft,
    extraCss,
  });
  const text = [
    `${labels.title.toUpperCase()} ${input.documentNumber}`,
    `${labels.party}: ${input.companyName}`,
    `${labels.client}: ${input.clientName}`,
    `Issued: ${input.issueDate}    ${labels.dateLabel}: ${input.dueDate}`,
    "",
    ...items.map(
      (item) =>
        `${item.description}  ${item.quantity} × ${money(item.unitPrice)} = ${money(item.amount)}`,
    ),
    "",
    `Subtotal: ${money(totals.subtotal)}`,
    totals.discount ? `Discount: −${money(totals.discount)}` : "",
    totals.tax ? `Tax (${input.taxRate}%): ${money(totals.tax)}` : "",
    totals.shipping ? `Shipping: ${money(totals.shipping)}` : "",
    `TOTAL: ${money(totals.total)}`,
    "",
    input.notes ? `Notes: ${input.notes}` : "",
    input.terms ? `Terms: ${input.terms}` : "",
  ]
    .filter((line) => line !== "")
    .join("\n");
  return { html, totals, items, text };
}

export function businessLetter(input: {
  senderName: string;
  senderDetails: string;
  recipientName: string;
  recipientDetails: string;
  date: string;
  subject: string;
  salutation: string;
  body: string;
  closing: string;
  signature: string;
  accentColor: string;
  pageSize: "a4" | "letter";
  template?: "classic" | "modern" | "minimal";
}): { html: string; text: string } {
  const paragraphs = input.body
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map(
      (paragraph) => `<p>${escapeHtml(paragraph).replaceAll("\n", "<br>")}</p>`,
    )
    .join("\n");
  const body = [
    '<div class="accent-bar"></div>',
    `<header><div><strong style="font-size:17px">${escapeHtml(input.senderName)}</strong><div class="muted">${escapeHtml(input.senderDetails).replaceAll("\n", "<br>")}</div></div><div class="muted">${escapeHtml(formatDate(input.date))}</div></header>`,
    `<div style="margin:28px 0"><strong>${escapeHtml(input.recipientName)}</strong><div class="muted">${escapeHtml(input.recipientDetails).replaceAll("\n", "<br>")}</div></div>`,
    `<h2 style="text-transform:none;font-size:16px">${escapeHtml(input.subject)}</h2>`,
    `<p>${escapeHtml(input.salutation)},</p>`,
    paragraphs,
    `<p style="margin-top:26px">${escapeHtml(input.closing)},</p>`,
    `<p style="margin-top:30px"><strong>${escapeHtml(input.signature || input.senderName)}</strong></p>`,
  ].join("\n");
  return {
    html: htmlDocument({
      title: input.subject || "Business letter",
      body,
      accent: input.accentColor,
      pageSize: input.pageSize,
      extraCss:
        input.template === "classic"
          ? 'body { font-family: Georgia, "Times New Roman", serif; }'
          : input.template === "minimal"
            ? "header { border-bottom: 1px solid #d8dbe0; padding-bottom: 10px; }"
            : "",
    }),
    text: [
      input.senderName,
      input.senderDetails,
      "",
      formatDate(input.date),
      "",
      input.recipientName,
      input.recipientDetails,
      "",
      input.subject,
      "",
      `${input.salutation},`,
      "",
      input.body,
      "",
      `${input.closing},`,
      input.signature || input.senderName,
    ].join("\n"),
  };
}

export function meetingAgenda(input: {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  facilitator: string;
  attendees: string;
  items: string;
  notes: string;
  accentColor: string;
}): { html: string; text: string } {
  const rows = parseRows(input.items, 40);
  if (!rows.length) throw new Error("Add at least one agenda item.");
  const items = rows.map((row) => ({
    topic: row[0] ?? "",
    minutes: Number(row[1] ?? 10),
    owner: row[2] ?? "",
  }));
  if (items.some((item) => !item.topic))
    throw new Error("Every agenda row needs a topic.");
  const totalMinutes = items.reduce(
    (sum, item) => sum + (Number.isFinite(item.minutes) ? item.minutes : 10),
    0,
  );
  const body = [
    '<div class="accent-bar"></div>',
    `<header><div><h1>${escapeHtml(input.title)}</h1><span class="muted">${escapeHtml(formatDate(input.date))} · ${escapeHtml(input.startTime)}–${escapeHtml(input.endTime)}</span></div><span class="badge">Agenda</span></header>`,
    '<div class="meta">',
    `<div><strong>Location</strong>${escapeHtml(input.location || "—")}</div>`,
    `<div><strong>Facilitator</strong>${escapeHtml(input.facilitator || "—")}</div>`,
    `<div><strong>Attendees</strong>${escapeHtml(input.attendees || "—")}</div>`,
    `<div><strong>Planned time</strong>${totalMinutes} minutes</div>`,
    "</div>",
    '<table><thead><tr><th>#</th><th>Topic</th><th>Owner</th><th class="num">Minutes</th></tr></thead><tbody>',
    ...items.map(
      (item, index) =>
        `<tr><td>${index + 1}</td><td>${escapeHtml(item.topic)}</td><td>${escapeHtml(item.owner)}</td><td class="num">${Number.isFinite(item.minutes) ? item.minutes : 10}</td></tr>`,
    ),
    "</tbody></table>",
    input.notes
      ? `<div class="notes"><div><h2>Preparation notes</h2><p>${escapeHtml(input.notes).replaceAll("\n", "<br>")}</p></div><div></div></div>`
      : "",
  ].join("\n");
  return {
    html: htmlDocument({ title: input.title, body, accent: input.accentColor }),
    text: [
      input.title,
      `${input.date} ${input.startTime}–${input.endTime}`,
      `Location: ${input.location}`,
      `Facilitator: ${input.facilitator}`,
      `Attendees: ${input.attendees}`,
      "",
      ...items.map(
        (item, index) =>
          `${index + 1}. ${item.topic} (${item.owner || "unassigned"}, ${item.minutes} min)`,
      ),
      "",
      input.notes,
    ].join("\n"),
  };
}

export function meetingMinutes(input: {
  title: string;
  date: string;
  attendees: string;
  absent: string;
  decisions: string;
  actions: string;
  discussion: string;
  accentColor: string;
}): { html: string; text: string } {
  const actions = parseRows(input.actions, 50).filter((row) => row[0]);
  const body = [
    '<div class="accent-bar"></div>',
    `<header><div><h1>${escapeHtml(input.title)}</h1><span class="muted">${escapeHtml(formatDate(input.date))}</span></div><span class="badge">Minutes</span></header>`,
    '<div class="meta">',
    `<div><strong>Attendees</strong>${escapeHtml(input.attendees || "—")}</div>`,
    `<div><strong>Absent</strong>${escapeHtml(input.absent || "—")}</div>`,
    "</div>",
    `<h2>Discussion</h2><p>${escapeHtml(input.discussion).replaceAll("\n", "<br>")}</p>`,
    `<h2 style="margin-top:22px">Decisions</h2><p>${escapeHtml(input.decisions).replaceAll("\n", "<br>")}</p>`,
    '<h2 style="margin-top:22px">Action items</h2>',
    "<table><thead><tr><th>Action</th><th>Owner</th><th>Due</th></tr></thead><tbody>",
    ...actions.map(
      (row) =>
        `<tr><td>${escapeHtml(row[0] ?? "")}</td><td>${escapeHtml(row[1] ?? "")}</td><td>${escapeHtml(row[2] ?? "")}</td></tr>`,
    ),
    "</tbody></table>",
  ].join("\n");
  return {
    html: htmlDocument({ title: input.title, body, accent: input.accentColor }),
    text: [
      input.title,
      input.date,
      `Attendees: ${input.attendees}`,
      `Absent: ${input.absent}`,
      "",
      "DISCUSSION",
      input.discussion,
      "",
      "DECISIONS",
      input.decisions,
      "",
      "ACTION ITEMS",
      ...actions.map(
        (row) =>
          `- ${row[0]} (${row[1] ?? "unassigned"}, due ${row[2] ?? "n/a"})`,
      ),
    ].join("\n"),
  };
}

export function projectProposal(input: {
  client: string;
  project: string;
  background: string;
  scope: string;
  deliverables: string;
  phases: string;
  investment: string;
  currency: string;
  validUntil: string;
  accentColor: string;
}): { html: string; text: string } {
  const phases = parseRows(input.phases, 20);
  const deliverables = input.deliverables
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const body = [
    '<div class="accent-bar"></div>',
    `<header><div><h1>${escapeHtml(input.project)}</h1><span class="muted">Prepared for ${escapeHtml(input.client)}</span></div><span class="badge">Proposal</span></header>`,
    `<div class="meta"><div><strong>Valid until</strong>${escapeHtml(formatDate(input.validUntil))}</div><div><strong>Investment</strong>${escapeHtml(input.investment ? formatMoney(Number(input.investment) || 0, input.currency) : "On request")}</div></div>`,
    `<h2>Background</h2><p>${escapeHtml(input.background).replaceAll("\n", "<br>")}</p>`,
    `<h2 style="margin-top:20px">Scope</h2><p>${escapeHtml(input.scope).replaceAll("\n", "<br>")}</p>`,
    '<h2 style="margin-top:20px">Deliverables</h2><ul>',
    ...deliverables.map((item) => `<li>${escapeHtml(item)}</li>`),
    "</ul>",
    '<h2 style="margin-top:20px">Timeline</h2>',
    '<table><thead><tr><th>Phase</th><th class="num">Duration</th><th>Notes</th></tr></thead><tbody>',
    ...phases.map(
      (row) =>
        `<tr><td>${escapeHtml(row[0] ?? "")}</td><td class="num">${escapeHtml(row[1] ?? "")}</td><td>${escapeHtml(row[2] ?? "")}</td></tr>`,
    ),
    "</tbody></table>",
    `<p class="muted" style="margin-top:24px">This proposal is a commercial draft, not a signed contract.</p>`,
  ].join("\n");
  return {
    html: htmlDocument({
      title: input.project,
      body,
      accent: input.accentColor,
    }),
    text: [
      `PROPOSAL: ${input.project}`,
      `Client: ${input.client}`,
      `Valid until: ${input.validUntil}`,
      `Investment: ${input.investment}`,
      "",
      "BACKGROUND",
      input.background,
      "",
      "SCOPE",
      input.scope,
      "",
      "DELIVERABLES",
      ...deliverables.map((item) => `- ${item}`),
      "",
      "TIMELINE",
      ...phases.map((row) => `- ${row[0]} (${row[1]}) ${row[2] ?? ""}`),
    ].join("\n"),
  };
}

export function certificate(input: {
  recipient: string;
  achievement: string;
  issuer: string;
  signer: string;
  date: string;
  template: "formal" | "modern" | "playful";
  orientation: "landscape" | "portrait";
  accentColor: string;
}): { html: string; text: string } {
  const palette =
    input.template === "playful"
      ? { bg: "#fff7ed", ink: "#3b2412", border: input.accentColor }
      : input.template === "modern"
        ? { bg: "#0f1115", ink: "#f4f5f7", border: input.accentColor }
        : { bg: "#fffdf8", ink: "#1c2330", border: input.accentColor };
  const width = input.orientation === "landscape" ? "297mm" : "210mm";
  const height = input.orientation === "landscape" ? "210mm" : "297mm";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Certificate for ${escapeHtml(input.recipient)}</title><style>
  @page { size: ${input.orientation}; margin: 0; }
  body { margin: 0; background: #e9e9e9; font-family: ${input.template === "playful" ? "'Comic Sans MS', 'Segoe Print', cursive" : "Georgia, 'Times New Roman', serif"}; }
  .certificate { width: ${width}; height: ${height}; box-sizing: border-box; margin: 16px auto; background: ${palette.bg}; color: ${palette.ink};
    padding: 20mm; position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
  .frame { position: absolute; inset: 10mm; border: 3px solid ${palette.border}; border-radius: ${input.template === "modern" ? "4px" : "14px"}; }
  .frame::after { content: ""; position: absolute; inset: 4mm; border: 1px solid ${palette.border}; opacity: 0.5; }
  h1 { font-size: 44px; letter-spacing: 0.14em; text-transform: uppercase; margin: 0 0 8px; color: ${palette.border}; }
  .recipient { font-size: 46px; margin: 26px 0 8px; font-style: italic; }
  .achievement { font-size: 18px; max-width: 80%; line-height: 1.6; }
  .signatures { display: flex; gap: 70px; margin-top: 54px; }
  .signatures div { border-top: 1px solid currentColor; padding-top: 8px; min-width: 180px; font-size: 13px; }
  .seal { width: 74px; height: 74px; border-radius: 50%; border: 3px double ${palette.border}; display: grid; place-items: center; font-size: 10px; letter-spacing: 0.1em; margin-top: 30px; color: ${palette.border}; }
  @media print { body { background: #fff; } .certificate { margin: 0; } }
  </style></head><body><main class="certificate"><div class="frame"></div>
  <h1>Certificate</h1><p style="letter-spacing:.24em;text-transform:uppercase;font-size:12px">of achievement</p>
  <p style="margin-top:28px">This certificate is presented to</p>
  <div class="recipient">${escapeHtml(input.recipient)}</div>
  <p class="achievement">${escapeHtml(input.achievement)}</p>
  <div class="signatures"><div>${escapeHtml(input.signer)}<br><span style="opacity:.7">Signature</span></div><div>${escapeHtml(input.issuer)}<br><span style="opacity:.7">Issuer</span></div><div>${escapeHtml(formatDate(input.date))}<br><span style="opacity:.7">Date</span></div></div>
  <div class="seal">OFFICIAL<br>SEAL</div>
  </main></body></html>`;
  return {
    html,
    text: `CERTIFICATE OF ACHIEVEMENT\n\nAwarded to: ${input.recipient}\n${input.achievement}\n\nIssuer: ${input.issuer}\nSigner: ${input.signer}\nDate: ${input.date}`,
  };
}

export function businessCard(input: {
  name: string;
  title: string;
  company: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  accentColor: string;
  layout: "classic" | "modern" | "minimal";
  background: string;
}): { html: string; text: string } {
  const ink = input.layout === "modern" ? "#ffffff" : "#16181d";
  const background = input.layout === "minimal" ? "#ffffff" : input.background;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Business card</title><style>
  body { margin: 0; padding: 24px; background: #ececec; font-family: "Helvetica Neue", Arial, sans-serif; }
  .card { width: 3.5in; height: 2in; box-sizing: border-box; background: ${background}; color: ${ink}; border-radius: ${input.layout === "classic" ? "2px" : "14px"}; padding: 0.28in;
    display: flex; flex-direction: column; justify-content: space-between; box-shadow: 0 10px 30px rgba(0,0,0,.18); position: relative; overflow: hidden; }
  .card::after { content: ""; position: absolute; right: -40px; bottom: -60px; width: 150px; height: 150px; border-radius: 50%; background: ${input.accentColor}; opacity: .9; }
  .name { font-size: 20px; font-weight: 700; letter-spacing: -0.01em; }
  .title { font-size: 12px; opacity: .8; }
  .company { font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: .12em; color: ${input.accentColor}; }
  .contact { font-size: 10.5px; line-height: 1.6; z-index: 1; }
  @media print { body { background: #fff; padding: 0; } .card { box-shadow: none; } @page { size: 3.5in 2in; margin: 0; } }
  </style></head><body><div class="card"><div><div class="company">${escapeHtml(input.company)}</div><div class="name" style="margin-top:10px">${escapeHtml(input.name)}</div><div class="title">${escapeHtml(input.title)}</div></div><div class="contact">${[
    input.email,
    input.phone,
    input.website,
    input.address,
  ]
    .filter(Boolean)
    .map((line) => escapeHtml(line))
    .join("<br>")}</div></div></body></html>`;
  return {
    html,
    text: `${input.name}\n${input.title}\n${input.company}\n${input.email}\n${input.phone}\n${input.website}\n${input.address}`,
  };
}
