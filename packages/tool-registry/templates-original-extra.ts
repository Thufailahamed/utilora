import {
  ink,
  lime,
  paper,
  mist,
  type Layer,
  type Sheet,
} from "@utilora/text-engine/templates";
import type { Design } from "./templates";

type TextOptions = {
  bold?: boolean;
  color?: string;
  font?: "Arial" | "Georgia" | "Courier New";
  w?: number;
  angle?: number;
  label?: string;
};

function wrapForWidth(
  value: string,
  width: number,
  size: number,
  font: "Arial" | "Georgia" | "Courier New",
  bold: boolean,
): string {
  const factor =
    (font === "Courier New" ? 0.62 : font === "Georgia" ? 0.53 : 0.55) *
    (bold ? 1.05 : 1);
  const maxChars = Math.max(4, Math.floor(width / (size * factor)));
  return value
    .split("\n")
    .map((line) => {
      if (line.length <= maxChars) return line;
      const words = line.split(" ");
      const out: string[] = [];
      let current = "";
      for (const word of words) {
        if (!current) current = word;
        else if ((current + " " + word).length <= maxChars)
          current += " " + word;
        else {
          if (current) out.push(current);
          if (word.length > maxChars) {
            let rest = word;
            while (rest.length > maxChars) {
              out.push(rest.slice(0, maxChars));
              rest = rest.slice(maxChars);
            }
            current = rest;
          } else current = word;
        }
      }
      if (current) out.push(current);
      return out.join("\n");
    })
    .join("\n");
}

function txt(
  label: string,
  value: string,
  x: number,
  y: number,
  size: number,
  options: TextOptions = {},
): Layer {
  const width = options.w ?? 220;
  const font = options.font ?? "Arial";
  const wrapped = wrapForWidth(value, width, size, font, options.bold ?? false);
  const lines = Math.max(1, wrapped.split("\n").length);
  return {
    kind: "text",
    label,
    value: wrapped,
    x,
    y,
    w: width,
    h: Math.max(size * 1.4, lines * size * 1.3 + size * 0.2),
    angle: options.angle ?? 0,
    color: options.color ?? ink,
    size,
    font,
    bold: options.bold ?? false,
  };
}

function box(
  label: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): Layer {
  return {
    kind: "rect",
    label,
    value: "",
    x: Math.max(0, x),
    y: Math.max(0, y),
    w: Math.max(1, w),
    h: Math.max(1, h),
    angle: 0,
    color,
    size: 12,
    font: "Arial",
    bold: false,
  };
}

function oval(
  label: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): Layer {
  return { ...box(label, x, y, w, h, color), kind: "ellipse" };
}

function sheet(background: string, ...layers: Layer[]): Sheet {
  return { background, layers };
}

function extra(
  id: string,
  title: string,
  group: string,
  subcategory: string,
  style: string,
  description: string,
  width: number,
  height: number,
  pages: Sheet[] | Sheet,
): Design {
  return {
    version: 1,
    id,
    title,
    group,
    style,
    description,
    width,
    height,
    pages: Array.isArray(pages) ? pages : [pages],
    tags: [
      group,
      subcategory,
      style,
      title.toLowerCase(),
      "original",
      "editable",
      "printable",
    ],
    license: "Utilora original",
    formats: ["SVG", "PNG", "JPEG", "JSON", "PDF"],
    subcategory,
    language: "en",
    sourceName: "Utilora original design",
    sourceId: "utilora-original",
    author: "Utilora",
    verifiedAt: "2026-12-24",
    editableFeatures: ["text", "shapes"],
    conversionLimitations: [],
    attributionRequirement: "none",
    attribution:
      "Original Utilora template authored with the shared template engine.",
    qualityScore: 92,
    sourceFormat: "utilora-v1",
  };
}

export const extraOriginalDesigns: Design[] = [
  extra(
    "studio-cover-letter",
    "Studio · Cover letter",
    "Career",
    "Cover letter",
    "Minimalist",
    "A restrained one-page application letter with a strong name block, recipient details, clear subject line and sign-off.",
    595,
    842,
    sheet(
      paper,
      box("Accent block", 44, 42, 48, 48, ink),
      txt("Initial", "S", 56, 48, 30, {
        bold: true,
        color: lime,
        font: "Arial",
        w: 30,
      }),
      txt("Name", "Jordan Avery", 108, 44, 24, { bold: true, w: 280 }),
      txt(
        "Role",
        "Product designer  /  jordan@example.com  /  Portland, OR",
        108,
        76,
        11,
        { color: "#555555", w: 410 },
      ),
      box("Header rule", 44, 124, 507, 2, ink),
      txt("Date", "24 December 2026", 44, 152, 11, {
        color: "#555555",
        w: 200,
      }),
      txt(
        "Recipient",
        "Hiring Team\nAlder Workshop\n42 Park Lane, Portland",
        44,
        186,
        12,
        { w: 240 },
      ),
      txt("Subject", "Application — Senior Product Designer", 44, 282, 17, {
        bold: true,
        w: 480,
      }),
      txt("Salutation", "Dear Hiring Team,", 44, 330, 12, { w: 480 }),
      txt(
        "Body",
        "I am writing to apply for the Senior Product Designer role at Alder Workshop. I have spent six years turning complex service journeys into calm, accessible digital tools for mission-led organisations.\n\nAt North Studio I led the redesign of a library booking service used by twelve branches. Research with staff and visitors reduced booking time by 38% and removed three unnecessary handoffs.\n\nWhat draws me to Alder is your commitment to craft and local manufacturing. I would bring a practical research process, a systems mindset and careful collaboration with engineering.\n\nThank you for considering my application. I would welcome the chance to discuss how I can contribute to your team.",
        44,
        362,
        12,
        { w: 480, color: "#2b2b2b" },
      ),
      txt("Closing", "Sincerely,\nJordan Avery", 44, 676, 12, {
        bold: true,
        w: 260,
      }),
      box("Footer rule", 44, 772, 507, 1, "#d9d9d5"),
      txt("Footer", "JORDAN AVERY  /  PORTFOLIO.EXAMPLE.COM", 44, 786, 9, {
        color: "#555555",
        w: 480,
      }),
    ),
  ),
  extra(
    "case-portfolio",
    "Case · Design portfolio",
    "Career",
    "Portfolio",
    "Editorial",
    "Two-page portfolio opener: a cover with an index of selected work and a project case-study page with problem, role, results and process.",
    595,
    842,
    [
      sheet(
        ink,
        box("Top accent", 44, 44, 58, 6, lime),
        txt("Portfolio label", "SELECTED WORK  /  2024–2026", 44, 76, 11, {
          color: lime,
          bold: true,
          w: 340,
        }),
        txt("Name", "Mira Chen", 42, 142, 54, {
          color: paper,
          font: "Georgia",
          w: 480,
        }),
        txt(
          "Discipline",
          "Service design & interactive products",
          44,
          218,
          18,
          { color: "#cfcfcb", w: 480 },
        ),
        box("Rule", 44, 290, 507, 2, "#4a4a48"),
        txt("Index heading", "CONTENTS", 44, 326, 11, {
          color: lime,
          bold: true,
          w: 180,
        }),
        txt(
          "Index",
          "01   Library booking service\n02   Neighborhood shade map\n03   Community repair network",
          44,
          358,
          17,
          { color: paper, font: "Georgia", w: 420 },
        ),
        box("Index block one", 44, 520, 150, 150, lime),
        txt("Index mark", "01", 62, 546, 54, {
          bold: true,
          color: ink,
          w: 120,
        }),
        txt(
          "Index note",
          "Service design\nResearch\nPrototyping",
          212,
          546,
          14,
          { color: paper, w: 280 },
        ),
        box("Index rule", 212, 594, 300, 1, "#4a4a48"),
        txt("Contact", "mira@example.com\nPortland, Oregon", 44, 742, 12, {
          color: "#cfcfcb",
          w: 360,
        }),
        txt("Footer", "PORTFOLIO  /  01", 472, 782, 10, {
          color: lime,
          w: 100,
        }),
      ),
      sheet(
        paper,
        txt("Case label", "CASE STUDY  /  01", 44, 44, 11, {
          bold: true,
          color: ink,
          w: 240,
        }),
        txt("Case title", "A calmer library booking service", 44, 84, 32, {
          bold: true,
          w: 500,
        }),
        txt(
          "Case intro",
          "Helping twelve neighborhood branches make room bookings simple for staff and visitors.",
          44,
          150,
          13,
          { color: "#555555", w: 500 },
        ),
        box("Hero block", 44, 226, 507, 196, ink),
        oval("Hero ornament", 390, 264, 118, 118, lime),
        oval("Hero ornament small", 368, 310, 54, 54, ink),
        txt("Hero label", "TWELVE BRANCHES  /  ONE BOOKING FLOW", 66, 262, 12, {
          color: lime,
          bold: true,
          w: 320,
        }),
        txt("Hero title", "From four steps\nto one clear path.", 64, 300, 25, {
          color: paper,
          font: "Georgia",
          w: 300,
        }),
        txt("Challenge heading", "THE CHALLENGE", 44, 462, 11, {
          bold: true,
          w: 200,
        }),
        txt(
          "Challenge",
          "Visitors had to call during limited hours to reserve a room. Staff managed requests across paper diaries and a spreadsheet.",
          44,
          492,
          12,
          { w: 230, color: "#2b2b2b" },
        ),
        txt("Approach heading", "THE APPROACH", 320, 462, 11, {
          bold: true,
          w: 200,
        }),
        txt(
          "Approach",
          "We mapped the front-desk journey, prototyped a self-service flow and tested it with twenty visitors and eight staff members.",
          320,
          492,
          12,
          { w: 230, color: "#2b2b2b" },
        ),
        box("Result band", 44, 624, 507, 112, mist),
        txt("Result one value", "38%", 62, 646, 30, { bold: true, w: 120 }),
        txt("Result one label", "less booking time", 64, 692, 11, {
          color: "#555555",
          w: 130,
        }),
        txt("Result two value", "3", 224, 646, 30, { bold: true, w: 80 }),
        txt("Result two label", "handoffs removed", 226, 692, 11, {
          color: "#555555",
          w: 140,
        }),
        txt("Result three value", "4.8/5", 388, 646, 30, {
          bold: true,
          w: 140,
        }),
        txt("Result three label", "visitor satisfaction", 390, 692, 11, {
          color: "#555555",
          w: 140,
        }),
        txt("Footer", "CASE 01  /  SERVICE DESIGN  /  MIRA CHEN", 44, 786, 9, {
          color: "#555555",
          w: 480,
        }),
      ),
    ],
  ),
  extra(
    "outline-business-plan",
    "Outline · Business plan",
    "Business",
    "Business plan",
    "Corporate",
    "A two-page business plan starter with a dark cover, executive summary, customer problem, operating model and milestone table.",
    595,
    842,
    [
      sheet(
        ink,
        box("Corner mark", 44, 44, 64, 8, lime),
        txt("Document label", "BUSINESS PLAN  /  2027", 44, 78, 12, {
          color: lime,
          bold: true,
          w: 320,
        }),
        txt("Title", "Alder\nCoffee Cart", 42, 188, 66, {
          color: paper,
          font: "Georgia",
          w: 480,
        }),
        txt(
          "Subtitle",
          "A neighborhood morning ritual for commuters, walkers and remote workers.",
          44,
          352,
          18,
          { color: "#cfcfcb", w: 420 },
        ),
        box("Rule", 44, 452, 507, 2, "#4a4a48"),
        txt("Prepared label", "PREPARED BY", 44, 494, 11, {
          color: lime,
          bold: true,
          w: 180,
        }),
        txt(
          "Prepared value",
          "Jordan Avery  /  Founder\nJanuary 2027",
          44,
          526,
          16,
          { color: paper, w: 360 },
        ),
        txt(
          "Confidential",
          "Confidential draft for planning and pilot funding. Figures are illustrative starting assumptions and must be validated locally.",
          44,
          700,
          11,
          { color: "#bdbdb8", w: 480 },
        ),
      ),
      sheet(
        paper,
        txt("Section label", "01  /  EXECUTIVE SUMMARY", 44, 44, 11, {
          bold: true,
          w: 300,
        }),
        txt(
          "Summary title",
          "A small cart with a clear morning job.",
          44,
          84,
          30,
          { bold: true, w: 500 },
        ),
        txt(
          "Summary body",
          "Alder Coffee Cart serves a tightly edited menu of espresso, batch brew and two pastries from a mobile cart near the western transit plaza. The business opens six weekday mornings and sells to commuters who value speed and consistency.",
          44,
          150,
          12,
          { w: 500, color: "#2b2b2b" },
        ),
        box("Model band", 44, 280, 507, 108, mist),
        txt("Model heading", "OPERATING MODEL", 62, 298, 11, {
          bold: true,
          w: 200,
        }),
        txt(
          "Model body",
          "Direct retail  /  weekday mornings  /  cashless payment  /  local roaster partner",
          62,
          330,
          14,
          { w: 470 },
        ),
        txt("Market heading", "CUSTOMER & PROBLEM", 44, 424, 11, {
          bold: true,
          w: 240,
        }),
        txt(
          "Market body",
          "The station plaza carries 9,000 weekday pedestrians in the morning peak. Existing cafés are two blocks away and face queues after 8 am. Customers want a good drink in under three minutes.",
          44,
          454,
          12,
          { w: 230, color: "#2b2b2b" },
        ),
        txt("Goals heading", "FIRST-YEAR GOALS", 320, 424, 11, {
          bold: true,
          w: 240,
        }),
        txt(
          "Goals body",
          "1.  Reach 80 sales per morning day by month six.\n2.  Keep average service time below 150 seconds.\n3.  Build two weekday wholesale partnerships.\n4.  Validate a second cart location.",
          320,
          454,
          12,
          { w: 225, color: "#2b2b2b" },
        ),
        box("Milestone header", 44, 650, 507, 34, ink),
        txt("Milestone heading", "MILESTONE PLAN", 58, 660, 10, {
          bold: true,
          color: paper,
          w: 300,
        }),
        txt(
          "Milestones",
          "Q1  Permits, roaster tasting, cart fit-out\nQ2  Soft launch and menu testing\nQ3  Loyalty cards and wholesale outreach\nQ4  Evaluate second location",
          48,
          704,
          11,
          { w: 480, color: "#2b2b2b" },
        ),
      ),
    ],
  ),
  extra(
    "profile-company-booklet",
    "Profile · Company booklet",
    "Business",
    "Company profile",
    "Corporate",
    "A two-page company profile with an about section, operating principles, team facts and contact page.",
    595,
    842,
    [
      sheet(
        paper,
        box("Top band", 0, 0, 595, 166, ink),
        txt("Label", "COMPANY PROFILE", 44, 40, 11, {
          color: lime,
          bold: true,
          w: 260,
        }),
        txt("Company name", "North Studio", 42, 72, 42, {
          color: paper,
          font: "Georgia",
          w: 480,
        }),
        txt(
          "Tagline",
          "Brand, service and spatial design for public places.",
          44,
          128,
          15,
          { color: "#cfcfcb", w: 480 },
        ),
        txt("About heading", "ABOUT", 44, 212, 11, { bold: true, w: 160 }),
        txt(
          "About",
          "North Studio is an independent design practice working where services meet physical space. We help libraries, clinics and community organizations turn everyday touchpoints into clear, welcoming experiences.",
          44,
          242,
          13,
          { w: 500, color: "#2b2b2b" },
        ),
        box("Stat one", 44, 392, 156, 126, mist),
        txt("Stat one value", "12", 62, 412, 40, { bold: true, w: 100 }),
        txt("Stat one label", "years in practice", 62, 474, 11, {
          color: "#555555",
          w: 120,
        }),
        box("Stat two", 222, 392, 156, 126, ink),
        txt("Stat two value", "48", 240, 412, 40, {
          color: lime,
          bold: true,
          w: 100,
        }),
        txt("Stat two label", "public projects", 240, 474, 11, {
          color: paper,
          w: 120,
        }),
        box("Stat three", 400, 392, 156, 126, mist),
        txt("Stat three value", "9", 418, 412, 40, { bold: true, w: 80 }),
        txt("Stat three label", "people on the core team", 418, 474, 11, {
          color: "#555555",
          w: 130,
        }),
        txt("Principles heading", "HOW WE WORK", 44, 574, 11, {
          bold: true,
          w: 200,
        }),
        txt(
          "Principles",
          "Research with the people who use the service.\nDesign prototypes early and test in context.\nDocument decisions so teams can carry them forward.",
          44,
          604,
          12,
          { w: 230, color: "#2b2b2b" },
        ),
        txt("Services heading", "SERVICES", 320, 574, 11, {
          bold: true,
          w: 200,
        }),
        txt(
          "Services",
          "Brand identity and wayfinding\nService design and blueprinting\nPublic space and exhibition design\nAccessible print systems",
          320,
          604,
          12,
          { w: 230, color: "#2b2b2b" },
        ),
      ),
      sheet(
        ink,
        txt("Back label", "LET’S MAKE SOMETHING CLEAR.", 44, 56, 12, {
          color: lime,
          bold: true,
          w: 460,
        }),
        txt("Back title", "Start with a\nconversation.", 42, 116, 48, {
          color: paper,
          font: "Georgia",
          w: 480,
        }),
        txt("Contact heading", "CONTACT", 44, 304, 11, {
          color: lime,
          bold: true,
          w: 180,
        }),
        txt(
          "Contact",
          "hello@northstudio.example\n+1 503 555 0148\n42 Park Lane, Portland, OR",
          44,
          338,
          18,
          { color: paper, w: 420 },
        ),
        box("Rule", 44, 500, 507, 1, "#4a4a48"),
        txt("Office heading", "STUDIO HOURS", 44, 532, 11, {
          color: lime,
          bold: true,
          w: 180,
        }),
        txt(
          "Office",
          "Monday–Thursday  /  9 am–5 pm\nFriday  /  by appointment",
          44,
          566,
          15,
          { color: "#cfcfcb", w: 400 },
        ),
        txt("Footer", "NORTH STUDIO  /  COMPANY PROFILE  /  02", 44, 782, 9, {
          color: "#cfcfcb",
          w: 480,
        }),
      ),
    ],
  ),
  extra(
    "till-receipt",
    "Till · Print receipt",
    "Finance",
    "Receipt",
    "Monochrome",
    "A narrow receipt layout with item rows, a simple total block, payment method, return policy and thank-you note.",
    360,
    560,
    sheet(
      paper,
      box("Top rule", 26, 24, 308, 3, ink),
      txt("Store name", "ALDER GOODS", 26, 38, 22, {
        bold: true,
        font: "Courier New",
        w: 308,
      }),
      txt(
        "Store meta",
        "42 Park Lane  /  Portland, OR\n+1 503 555 0188  /  alder.example",
        26,
        78,
        10,
        { font: "Courier New", color: "#555555", w: 308 },
      ),
      txt(
        "Receipt meta",
        "RECEIPT  /  #0248\n24 Dec 2026  /  10:42 AM",
        26,
        124,
        11,
        { font: "Courier New", w: 308 },
      ),
      box("Rule one", 26, 168, 308, 1, ink),
      txt(
        "Items",
        "Pour-over coffee        2      9.00\nOat milk                1      0.75\nRye toast               1      6.50\nSeasonal jam            1      4.25",
        26,
        184,
        11,
        { font: "Courier New", w: 308 },
      ),
      box("Rule two", 26, 278, 308, 1, ink),
      txt(
        "Subtotal",
        "SUBTOTAL                       20.50\nTAX                              0.00",
        26,
        294,
        11,
        { font: "Courier New", w: 308 },
      ),
      box("Total band", 26, 342, 308, 42, ink),
      txt("Total", "TOTAL                 USD    20.50", 38, 354, 13, {
        bold: true,
        font: "Courier New",
        color: lime,
        w: 290,
      }),
      txt("Payment", "PAID BY CARD  /  VISA **4421", 26, 404, 11, {
        font: "Courier New",
        w: 308,
      }),
      txt(
        "Policy",
        "Returns within 14 days with receipt.\nThank you for visiting Alder Goods.",
        26,
        456,
        10,
        { font: "Courier New", color: "#555555", w: 308 },
      ),
      box("Barcode line", 90, 520, 180, 18, ink),
      box("Barcode white stripe one", 100, 520, 2, 18, paper),
      box("Barcode white stripe two", 114, 520, 3, 18, paper),
      box("Barcode white stripe three", 132, 520, 2, 18, paper),
      box("Barcode white stripe four", 154, 520, 3, 18, paper),
      box("Barcode white stripe five", 188, 520, 2, 18, paper),
      box("Barcode white stripe six", 210, 520, 3, 18, paper),
      box("Barcode white stripe seven", 244, 520, 2, 18, paper),
    ),
  ),
  extra(
    "ledger-expense-tracker",
    "Ledger · Expense tracker",
    "Finance",
    "Expense tracker",
    "Minimalist",
    "A landscape monthly expense tracker with a budget versus actual table, category rows and a summary strip.",
    842,
    595,
    sheet(
      paper,
      txt("Title", "Monthly expense tracker", 36, 32, 24, {
        bold: true,
        w: 420,
      }),
      txt("Period", "Month  /  December 2026", 574, 42, 11, {
        color: "#555555",
        w: 220,
      }),
      box("Header bar", 36, 96, 770, 32, ink),
      txt(
        "Header labels",
        "CATEGORY                     BUDGET        ACTUAL        DIFFERENCE",
        48,
        105,
        10,
        { bold: true, color: paper, font: "Courier New", w: 740 },
      ),
      ...[
        "Home & rent              1,850.00        1,850.00            0.00\nUtilities                     240.00          221.40          +18.60\nGroceries                    520.00          486.15          +33.85\nTransport                    160.00          182.00          -22.00\nInsurance                    145.00          145.00            0.00\nSavings                      400.00          400.00            0.00\nFun & dining                  180.00          136.50          +43.50",
      ]
        .map((row, i) => [
          box(`Row rule ${i + 1}`, 36, 144 + i * 44, 770, 0.7, "#dedede"),
          txt(`Expense row ${i + 1}`, row, 48, 128 + i * 44 + 6, 10.5, {
            font: "Courier New",
            w: 740,
          }),
        ])
        .flat(),
      box("Summary band", 36, 472, 770, 74, mist),
      txt(
        "Summary labels",
        "TOTAL BUDGET                3,495.00\nTOTAL SPENT                 3,421.05\nREMAINING                     73.95",
        50,
        484,
        11,
        { font: "Courier New", bold: true, w: 740 },
      ),
      txt(
        "Footnote",
        "Edit the category labels, budget and actual values each month. Figures are sample amounts.",
        36,
        562,
        9.5,
        { color: "#555555", w: 700 },
      ),
    ),
  ),
  extra(
    "market-flyer",
    "Market · Event flyer",
    "Posters",
    "Flyer",
    "Creative",
    "A bold A4 event flyer with a dark masthead, lime geometry, date, location, three programme highlights and a clear RSVP line.",
    595,
    842,
    sheet(
      paper,
      box("Masthead", 0, 0, 595, 286, ink),
      oval("Lime disc", 372, 54, 176, 176, lime),
      oval("Ink disc center", 432, 114, 56, 56, ink),
      txt("Eyebrow", "NEIGHBORHOOD DESIGN WEEK  /  VOL. 04", 44, 38, 11, {
        color: lime,
        bold: true,
        w: 380,
      }),
      txt("Title", "Make\nroom.", 40, 86, 82, {
        color: paper,
        bold: true,
        w: 360,
      }),
      txt("Date", "SAT 12 JUNE  /  10–4 PM", 44, 308, 22, {
        bold: true,
        w: 430,
      }),
      txt("Venue", "Alder Hall  /  42 Park Lane  /  Free entry", 44, 348, 13, {
        color: "#555555",
        w: 480,
      }),
      box("Divider", 44, 392, 507, 2, ink),
      ...[
        "01  Open studio",
        "02  Repair clinic",
        "03  Community table",
      ].flatMap((heading, i) => [
        box(
          `Highlight tile ${i + 1}`,
          44 + i * 174,
          420,
          160,
          152,
          i === 1 ? ink : mist,
        ),
        txt(
          `Highlight number ${i + 1}`,
          heading.slice(0, 2),
          60 + i * 174,
          438,
          30,
          {
            bold: true,
            color: i === 1 ? lime : ink,
            w: 60,
          },
        ),
        txt(
          `Highlight title ${i + 1}`,
          heading.slice(4),
          60 + i * 174,
          490,
          15,
          {
            bold: true,
            color: i === 1 ? paper : ink,
            w: 128,
          },
        ),
        txt(
          `Highlight note ${i + 1}`,
          [
            "Tour four working studios and meet the makers.",
            "Bring a small household repair and learn a fix.",
            "Share a meal and swap tools with neighbors.",
          ][i]!,
          60 + i * 174,
          520,
          9.5,
          { color: i === 1 ? "#d6d6d2" : "#555555", w: 128 },
        ),
      ]),
      txt(
        "Programme",
        "WORKSHOPS  /  OPEN STUDIOS  /  REPAIR CLINIC  /  LOCAL MAKERS",
        44,
        618,
        11,
        { bold: true, color: "#555555", w: 507 },
      ),
      box("RSVP band", 44, 662, 507, 104, lime),
      txt("RSVP title", "Reserve a free workshop seat", 62, 682, 21, {
        bold: true,
        w: 360,
      }),
      txt(
        "RSVP link",
        "events.alder.example  /  hello@alder.example",
        62,
        722,
        12,
        { w: 440 },
      ),
      txt("Footer", "ALDER HALL  /  SAT 12 JUNE  /  FREE ENTRY", 44, 792, 10, {
        color: "#555555",
        w: 480,
      }),
    ),
  ),
  extra(
    "studio-tri-fold",
    "Studio · Tri-fold brochure",
    "Posters",
    "Brochure",
    "Corporate",
    "A landscape tri-fold brochure with three clear panels: who we are, what we do and how to get in touch.",
    842,
    595,
    sheet(
      paper,
      box("Left panel band", 0, 0, 280, 595, ink),
      txt("Left eyebrow", "NORTH STUDIO", 32, 40, 11, {
        color: lime,
        bold: true,
        w: 200,
      }),
      txt("Left title", "Clear spaces.\nBetter days.", 30, 104, 34, {
        color: paper,
        font: "Georgia",
        w: 240,
      }),
      txt(
        "Left body",
        "We design services, signage and public interiors that help people find their way with confidence.",
        32,
        244,
        12,
        { color: "#d6d6d2", w: 216 },
      ),
      oval("Left ornament", 32, 416, 92, 92, lime),
      oval("Left ornament inner", 56, 440, 44, 44, ink),
      txt("Left footer", "PORTLAND  /  EST. 2014", 32, 542, 10, {
        color: "#d6d6d2",
        w: 216,
      }),
      box("Fold mark one", 280, 0, 1, 595, "#dcdcd8"),
      box("Fold mark two", 560, 0, 1, 595, "#dcdcd8"),
      txt("Middle eyebrow", "WHAT WE DO", 304, 40, 11, { bold: true, w: 220 }),
      txt("Middle title", "From first question to opening day.", 302, 84, 27, {
        bold: true,
        w: 232,
      }),
      txt(
        "Middle services",
        "01  Research & consultation\nUnderstand the people and place.\n\n02  Identity & wayfinding\nBuild a legible, welcoming system.\n\n03  Space & documents\nPrototype and test real touchpoints.",
        304,
        192,
        12,
        { w: 232, color: "#2b2b2b" },
      ),
      box("Middle quote band", 304, 422, 232, 106, mist),
      txt(
        "Middle quote",
        "“Clarity is a form of care for visitors and staff alike.”",
        320,
        440,
        15,
        { font: "Georgia", w: 202 },
      ),
      txt("Right eyebrow", "START A PROJECT", 584, 40, 11, {
        bold: true,
        w: 220,
      }),
      txt("Right title", "Let’s make it\nwork for everyone.", 582, 84, 28, {
        bold: true,
        w: 228,
      }),
      txt(
        "Right body",
        "Tell us about your place, your visitors and what needs to change. We usually reply within two working days.",
        584,
        180,
        12,
        { color: "#2b2b2b", w: 224 },
      ),
      txt(
        "Right contact",
        "hello@northstudio.example\n+1 503 555 0148\n42 Park Lane\nPortland, OR 97205",
        584,
        292,
        13,
        { w: 224 },
      ),
      box("Right CTA", 584, 454, 216, 58, ink),
      txt("Right CTA text", "BOOK AN INTRO CALL", 600, 474, 12, {
        color: lime,
        bold: true,
        w: 190,
      }),
      txt("Right footer", "North Studio  /  Company brochure", 584, 542, 9, {
        color: "#555555",
        w: 224,
      }),
    ),
  ),
  extra(
    "goods-catalog",
    "Goods · Product catalog",
    "Posters",
    "Product catalog",
    "Modern",
    "A two-page product catalog template with four product cards per page, item names, short descriptions and price placeholders.",
    595,
    842,
    [
      sheet(
        paper,
        txt("Catalog eyebrow", "ALDER GOODS  /  CATALOG 2027", 44, 40, 11, {
          bold: true,
          w: 320,
        }),
        txt("Catalog title", "Useful objects for slow mornings.", 42, 74, 30, {
          font: "Georgia",
          w: 500,
        }),
        box("Intro rule", 44, 136, 507, 2, ink),
        ...[
          "Oat ceramic mug\nStoneware  /  320 ml",
          "Linen market tote\nNatural canvas  /  38 cm",
          "Pour-over dripper\nGlass  /  02 cup",
          "Rye toast plate\nSpeckled stoneware",
        ].flatMap((label, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const x = 44 + col * 264;
          const y = 176 + row * 306;
          const title = label.split("\n")[0]!;
          const meta = label.split("\n")[1]!;
          return [
            box(
              `Product panel ${i + 1}`,
              x,
              y,
              243,
              198,
              i % 3 === 1 ? ink : mist,
            ),
            oval(
              `Product form ${i + 1}`,
              x + 70,
              y + 28,
              104,
              142,
              i % 3 === 1 ? lime : paper,
            ),
            txt(`Product name ${i + 1}`, title, x, y + 212, 16, {
              bold: true,
              w: 223,
            }),
            txt(`Product meta ${i + 1}`, meta, x, y + 240, 11, {
              color: "#555555",
              w: 223,
            }),
            txt(
              `Product price ${i + 1}`,
              ["$28", "$34", "$42", "$26"][i]!,
              x + 182,
              y + 212,
              14,
              { bold: true, w: 60 },
            ),
          ];
        }),
        txt(
          "Catalog footer",
          "ALDER GOODS  /  ALDER.EXAMPLE  /  PAGE 01",
          44,
          792,
          9,
          { color: "#555555", w: 480 },
        ),
      ),
      sheet(
        paper,
        txt(
          "Catalog page two label",
          "ALDER GOODS  /  COLLECTION NOTES",
          44,
          40,
          11,
          { bold: true, w: 320 },
        ),
        txt(
          "Catalog page two title",
          "Small-batch objects, made to be used daily.",
          42,
          74,
          28,
          { font: "Georgia", w: 500 },
        ),
        box("Page two band", 44, 170, 507, 226, ink),
        oval("Page two ornament one", 76, 204, 130, 130, lime),
        box("Page two ornament two", 252, 234, 150, 104, paper),
        txt(
          "Page two statement",
          "Natural materials  /  Repair-friendly  /  Made in small batches",
          76,
          356,
          12,
          { color: paper, w: 430 },
        ),
        txt("Care heading", "CARE & MATERIALS", 44, 438, 11, {
          bold: true,
          w: 240,
        }),
        txt(
          "Care body",
          "Hand wash stoneware in warm water. Air dry linen fully before folding. Glass drippers are dishwasher safe on the top rack.",
          44,
          468,
          12,
          { color: "#2b2b2b", w: 230 },
        ),
        txt("Order heading", "ORDERING", 320, 438, 11, { bold: true, w: 240 }),
        txt(
          "Order body",
          "Orders dispatch within three working days. Local pickup is available at Alder Goods, 42 Park Lane, Portland.",
          320,
          468,
          12,
          { color: "#2b2b2b", w: 225 },
        ),
        txt(
          "Catalog page two footer",
          "ALDER GOODS  /  ALDER.EXAMPLE  /  PAGE 02",
          44,
          792,
          9,
          { color: "#555555", w: 480 },
        ),
      ),
    ],
  ),
  extra(
    "vows-day-plan",
    "Day plan · Wedding planner",
    "Certificates",
    "Wedding planner",
    "Elegant",
    "An elegant wedding-day schedule with a ceremony and reception timeline, vendor notes, guest checklist and emergency contacts.",
    595,
    842,
    sheet(
      paper,
      box("Top frame", 32, 32, 531, 778, paper),
      box("Inner frame top", 32, 32, 531, 5, ink),
      box("Inner frame bottom", 32, 805, 531, 5, ink),
      txt("Eyebrow", "WEDDING DAY  /  RUNNING ORDER", 56, 64, 11, {
        bold: true,
        color: "#555555",
        w: 360,
      }),
      txt("Names", "Robin & Ellis", 54, 102, 44, { font: "Georgia", w: 480 }),
      txt(
        "Date line",
        "Saturday  /  12 June 2027  /  The Orchard, West Road",
        56,
        168,
        12,
        { color: "#555555", w: 460 },
      ),
      box("Rule", 56, 208, 483, 1.5, ink),
      txt("Timeline heading", "DAY TIMELINE", 56, 232, 11, {
        bold: true,
        w: 200,
      }),
      ...[
        ["10:00", "Venue access & florals arrive"],
        ["12:30", "Ceremony seating opens"],
        ["13:00", "Ceremony in the orchard"],
        ["14:00", "Garden drinks & photographs"],
        ["16:00", "Dinner and speeches"],
        ["19:30", "First dance & evening food"],
        ["22:30", "Last song & venue close"],
      ].flatMap(([time, event], i) => [
        txt(`Time ${i + 1}`, time!, 56, 270 + i * 44, 12, {
          bold: true,
          font: "Courier New",
          w: 70,
        }),
        box(`Timeline dot ${i + 1}`, 138, 278 + i * 44, 8, 8, ink),
        txt(`Event ${i + 1}`, event!, 164, 270 + i * 44, 12, { w: 360 }),
        box(`Timeline rule ${i + 1}`, 164, 298 + i * 44, 360, 0.5, "#dedede"),
      ]),
      txt("Contacts heading", "IMPORTANT CONTACTS", 56, 606, 11, {
        bold: true,
        w: 240,
      }),
      txt(
        "Contacts",
        "Venue  /  hello@theorchard.example  /  503 555 0101\nPhotographer  /  studio@example.com\nPlanner  /  plan@example.com",
        56,
        636,
        11,
        { color: "#2b2b2b", w: 470 },
      ),
      txt("Checklist heading", "FINAL CHECKLIST", 56, 718, 11, {
        bold: true,
        w: 240,
      }),
      txt(
        "Checklist",
        "[  ] Rings    [  ] Vows cards    [  ] Vendor payments    [  ] Guest seating",
        56,
        748,
        11,
        { color: "#2b2b2b", w: 480 },
      ),
    ),
  ),
  extra(
    "revision-study-planner",
    "Revision · Study planner",
    "Planners",
    "Study planner",
    "Academic",
    "A landscape weekly study planner with seven day columns, focused morning, afternoon and evening blocks, and a weekly review strip.",
    842,
    595,
    sheet(
      paper,
      txt("Title", "Weekly study planner", 36, 30, 24, { bold: true, w: 360 }),
      txt("Week", "Week of  /  ________", 632, 40, 11, {
        color: "#555555",
        w: 170,
      }),
      box("Header band", 36, 86, 770, 34, ink),
      ...["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].flatMap((day, i) => [
        txt(`Day header ${day}`, day.toUpperCase(), 50 + i * 108, 96, 11, {
          bold: true,
          color: paper,
          font: "Courier New",
          w: 96,
        }),
        box(`Day divider ${day}`, 36 + i * 110 + 108, 120, 0.7, 392, "#dedede"),
      ]),
      ...[
        "MORNING\n\nFocus block\n\n",
        "AFTERNOON\n\nPractice\n\n",
        "EVENING\n\nReview\n\n",
      ].flatMap((label, r) => [
        box(`Block band ${r}`, 36, 132 + r * 132, 770, 22, mist),
        txt(`Block label ${r}`, label.trim(), 48, 137 + r * 132, 9.5, {
          bold: true,
          color: "#555555",
          w: 200,
        }),
        box(`Block rule ${r}`, 36, 264 + r * 132, 770, 1, "#dedede"),
      ]),
      txt("Review heading", "WEEKLY REVIEW", 36, 536, 10, {
        bold: true,
        w: 160,
      }),
      txt(
        "Review",
        "Completed  /  ____________________________________    Carry forward  /  ____________________________________",
        36,
        560,
        11,
        { color: "#2b2b2b", w: 760 },
      ),
    ),
  ),
  extra(
    "classroom-lesson-plan",
    "Classroom · Lesson plan",
    "Education",
    "Lesson plan",
    "Academic",
    "A one-page lesson plan canvas with learning objectives, materials, timed activities, differentiation and exit assessment.",
    595,
    842,
    sheet(
      paper,
      box("Header band", 0, 0, 595, 126, ink),
      txt("Header eyebrow", "LESSON PLAN  /  UNIT 04", 44, 34, 11, {
        color: lime,
        bold: true,
        w: 280,
      }),
      txt("Lesson title", "How plants move water", 42, 64, 32, {
        color: paper,
        font: "Georgia",
        w: 500,
      }),
      txt("Meta", "Grade 6  /  50 minutes  /  Science", 44, 178, 12, {
        bold: true,
        w: 480,
      }),
      txt("Objectives heading", "LEARNING OBJECTIVES", 44, 224, 11, {
        bold: true,
        w: 260,
      }),
      txt(
        "Objectives",
        "Students will trace the path of water from roots to leaves.\nStudents will explain transpiration using a simple model.\nStudents will record observations from a celery demonstration.",
        44,
        252,
        12,
        { w: 500, color: "#2b2b2b" },
      ),
      box("Materials panel", 44, 338, 243, 138, mist),
      txt("Materials heading", "MATERIALS", 60, 354, 10.5, {
        bold: true,
        w: 200,
      }),
      txt(
        "Materials",
        "Celery stalks with leaves\nBlue food colouring\nClear cups and water\nHand lenses and observation cards",
        60,
        384,
        11,
        { w: 214, color: "#2b2b2b" },
      ),
      box("Differentiation panel", 308, 338, 243, 138, mist),
      txt("Differentiation heading", "DIFFERENTIATION", 324, 354, 10.5, {
        bold: true,
        w: 200,
      }),
      txt(
        "Differentiation",
        "Support: labelled diagram word bank\nCore: draw and label the water path\nExtension: design a fair-test question",
        324,
        384,
        11,
        { w: 212, color: "#2b2b2b" },
      ),
      box("Activities header", 44, 506, 507, 32, ink),
      txt("Activities heading", "TIMED ACTIVITIES", 58, 514, 10.5, {
        bold: true,
        color: paper,
        w: 240,
      }),
      txt(
        "Activities",
        "0–5 min      Hook: ask where water goes after rain.\n5–15 min    Set up the celery demonstration and predictions.\n15–30 min  Observe, sketch and label the stem cross-section.\n30–43 min  Small-group explanation using the model.\n43–50 min  Exit ticket: order the water path.",
        48,
        558,
        11,
        { w: 480, color: "#2b2b2b" },
      ),
      txt("Assessment heading", "EXIT ASSESSMENT", 44, 716, 11, {
        bold: true,
        w: 220,
      }),
      txt(
        "Assessment",
        "Draw arrows on the leaf diagram to show the direction of water movement. Write one sentence explaining why the leaves wilt on a hot day.",
        44,
        744,
        11,
        { w: 500, color: "#2b2b2b" },
      ),
    ),
  ),
  extra(
    "signal-infographic",
    "Signal · Process infographic",
    "Education",
    "Infographic",
    "Creative",
    "A landscape four-step process infographic with large numerals, coloured columns and editable stage descriptions.",
    842,
    595,
    sheet(
      paper,
      txt("Eyebrow", "FIELD GUIDE  /  FOUR STEPS", 36, 34, 11, {
        bold: true,
        color: "#555555",
        w: 300,
      }),
      txt("Title", "How a neighborhood shade pilot works", 34, 66, 34, {
        font: "Georgia",
        w: 700,
      }),
      txt(
        "Subtitle",
        "A simple test-and-learn sequence for block-level heat relief.",
        36,
        126,
        13,
        { color: "#555555", w: 600 },
      ),
      ...["Listen", "Map", "Install", "Measure"].flatMap((step, i) => {
        const x = 36 + i * 194;
        const dark = i % 2 === 1;
        return [
          box(`Step panel ${i + 1}`, x, 192, 178, 306, dark ? ink : mist),
          txt(`Step number ${i + 1}`, `0${i + 1}`, x + 16, 214, 46, {
            bold: true,
            color: dark ? lime : ink,
            w: 100,
          }),
          txt(`Step title ${i + 1}`, step, x + 16, 286, 20, {
            bold: true,
            color: dark ? paper : ink,
            w: 146,
          }),
          txt(
            `Step body ${i + 1}`,
            [
              "Walk the block with residents and note where shade is missing at midday.",
              "Record tree canopy, pavement and bench locations on a shared base map.",
              "Place modular shade panels at the three busiest exposed stops.",
              "Log surface temperatures and rider feedback before and after installation.",
            ][i]!,
            x + 16,
            326,
            11.5,
            { color: dark ? "#d6d6d2" : "#2b2b2b", w: 144 },
          ),
          txt(
            `Step caption ${i + 1}`,
            ["WEEK 1", "WEEK 2", "WEEK 4", "WEEK 8"][i]!,
            x + 16,
            452,
            10,
            { bold: true, color: dark ? lime : ink, w: 120 },
          ),
        ];
      }),
      txt(
        "Footer",
        "PILOT FRAMEWORK  /  EDIT EACH STEP TO MATCH YOUR PROJECT",
        36,
        540,
        10,
        { color: "#555555", w: 600 },
      ),
    ),
  ),
  extra(
    "axis-org-chart",
    "Axis · Team org chart",
    "Business",
    "Org chart",
    "Corporate",
    "A landscape organization chart with a director, three teams, six role cards and connector lines, all editable.",
    792,
    612,
    sheet(
      paper,
      txt("Title", "Studio organization", 36, 30, 24, { bold: true, w: 360 }),
      txt("Meta", "Updated  /  December 2026", 570, 40, 11, {
        color: "#555555",
        w: 190,
      }),
      box("Director card", 286, 98, 220, 84, ink),
      txt("Director name", "Mira Chen", 302, 116, 17, {
        bold: true,
        color: paper,
        w: 180,
      }),
      txt("Director role", "Executive Director", 302, 146, 11, {
        color: lime,
        w: 180,
      }),
      box("Director stem", 395.25, 182, 1.5, 40, ink),
      box("Team connector bar", 143.25, 222, 480, 1.5, ink),
      ...["Design", "Service", "Operations"].flatMap((team, i) => {
        const x = 62 + i * 252;
        const center = x + 82;
        const dark = i === 1;
        const roles = [
          [
            "Nora Lane",
            "Senior designer\nPrint & editorial",
            "Remy Stone",
            "Production designer\nDigital & motion",
          ],
          [
            "Theo Park",
            "Service designer\nResearch & testing",
            "Casey Wu",
            "Communications\nPartnerships",
          ],
          [
            "Iris Bell",
            "Studio manager\nScheduling & vendors",
            "Devon Hale",
            "Finance\nAdministration",
          ],
        ][i]!;
        return [
          box(`Team drop ${team}`, center - 0.75, 222, 1.5, 44, ink),
          box(`Team card ${team}`, x, 266, 164, 64, dark ? lime : mist),
          txt(`Team name ${team}`, team, x + 14, 280, 15, {
            bold: true,
            w: 136,
          }),
          txt(`Team lead ${team}`, `Lead: ${roles[0]}`, x + 14, 304, 10, {
            color: "#555555",
            w: 136,
          }),
          box(`Role stem A ${team}`, center - 0.75, 330, 1.5, 22, ink),
          box(`Role card A ${team}`, x, 352, 164, 66, paper),
          box(`Role card A top ${team}`, x, 352, 164, 2, ink),
          txt(`Role name A ${team}`, roles[0]!, x + 12, 366, 12.5, {
            bold: true,
            w: 140,
          }),
          txt(`Role text A ${team}`, roles[1]!, x + 12, 388, 10, {
            color: "#555555",
            w: 140,
          }),
          box(`Role stem B ${team}`, center - 0.75, 418, 1.5, 18, ink),
          box(`Role card B ${team}`, x, 436, 164, 66, paper),
          box(`Role card B top ${team}`, x, 436, 164, 2, ink),
          txt(`Role name B ${team}`, roles[2]!, x + 12, 450, 12.5, {
            bold: true,
            w: 140,
          }),
          txt(`Role text B ${team}`, roles[3]!, x + 12, 472, 10, {
            color: "#555555",
            w: 140,
          }),
        ];
      }),
      txt(
        "Footer",
        "UTILORA ORIGINAL  /  EDIT ROLES AND NAMES AS YOUR TEAM CHANGES",
        36,
        584,
        9,
        { color: "#555555", w: 520 },
      ),
    ),
  ),
  extra(
    "panel-hiring-scorecard",
    "Panel · Hiring scorecard",
    "Business",
    "HR document",
    "Minimalist",
    "A structured interview scorecard with candidate details, six assessed criteria, a 1–5 rating grid, evidence notes and a recommendation block.",
    595,
    842,
    sheet(
      paper,
      box("Header band", 0, 0, 595, 108, ink),
      txt("Header eyebrow", "INTERVIEW PANEL  /  CONFIDENTIAL", 44, 30, 11, {
        color: lime,
        bold: true,
        w: 320,
      }),
      txt("Header title", "Candidate scorecard", 42, 56, 32, {
        color: paper,
        bold: true,
        w: 460,
      }),
      txt(
        "Role line",
        "Role  /  Senior Product Designer                    Date  /  ____________",
        44,
        144,
        12,
        { bold: true, w: 500 },
      ),
      txt(
        "Candidate line",
        "Candidate  /  ____________________                 Interviewer  /  ____________________",
        44,
        180,
        12,
        { w: 500 },
      ),
      box("Header row", 44, 232, 507, 32, mist),
      txt(
        "Column headings",
        "CRITERION                                  1    2    3    4    5      NOTES",
        56,
        242,
        10,
        { bold: true, font: "Courier New", w: 490 },
      ),
      ...[
        "Research and synthesis",
        "Interaction craft",
        "Systems thinking",
        "Collaboration",
        "Communication",
        "Accessibility",
      ].flatMap((criterion, i) => [
        box(`Row rule ${i + 1}`, 44, 264 + i * 52 + 40, 507, 0.7, "#dedede"),
        txt(`Criterion ${i + 1}`, criterion, 56, 280 + i * 52, 11, { w: 190 }),
        txt(
          `Rating boxes ${i + 1}`,
          "☐    ☐    ☐    ☐    ☐",
          262,
          280 + i * 52,
          12,
          { font: "Arial", w: 130 },
        ),
        txt(
          `Notes line ${i + 1}`,
          "________________________________",
          398,
          280 + i * 52,
          11,
          { color: "#777777", w: 150 },
        ),
      ]),
      box("Evidence panel", 44, 614, 507, 102, mist),
      txt("Evidence heading", "EVIDENCE & FOLLOW-UP", 60, 628, 10, {
        bold: true,
        w: 240,
      }),
      txt(
        "Evidence lines",
        "_________________________________________________________________\n_________________________________________________________________\n_________________________________________________________________",
        60,
        658,
        11,
        { color: "#777777", w: 472 },
      ),
      txt("Recommendation heading", "RECOMMENDATION", 44, 742, 10, {
        bold: true,
        w: 240,
      }),
      txt(
        "Recommendation",
        "☐  Strong yes      ☐  Yes      ☐  Hold      ☐  No",
        44,
        770,
        12,
        { w: 480 },
      ),
    ),
  ),
];

export type ExtraOriginalDesign = Design;
