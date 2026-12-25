import {
  type as t,
  shape as r,
  ink,
  lime,
  paper,
  mist,
  type Project,
  type Sheet,
  type Layer,
} from "@utilora/text-engine/templates";
import { acquiredDesigns } from "./templates-acquired.ts";
export type Design = Project & {
  title: string;
  group: string;
  style: string;
  description: string;
  tags: string[];
  license: string;
  formats: string[];
  subcategory?: string;
  collections?: string[];
  language?: string;
  sourceName?: string;
  sourceUrl?: string;
  author?: string;
  licenseUrl?: string;
  attribution?: string;
  attributionRequirement?: "none" | "credit" | "credit-and-share-alike";
  editableFeatures?: string[];
  conversionLimitations?: string[];
  verifiedAt?: string;
  qualityScore?: number;
  sourceFormat?: string;
  sourceId?: string;
};
const page = (...layers: Layer[]): Sheet => ({ background: paper, layers });
const night = (...layers: Layer[]): Sheet => ({ background: ink, layers });
const serif = (
  label: string,
  value: string,
  x: number,
  y: number,
  size: number,
  color = ink,
) => t(label, value, x, y, size, false, color, "Georgia");
const caps = (s: string, x: number, y: number, color = ink) =>
  t("Heading", s, x, y, 13, true, color);
function design(
  id: string,
  title: string,
  group: string,
  style: string,
  description: string,
  width: number,
  height: number,
  ...pages: Sheet[]
): Design {
  return {
    id,
    title,
    group,
    style,
    description,
    width,
    height,
    pages,
    version: 1,
    tags: [group, style, title],
    license: "Utilora original",
    formats: ["SVG", "PNG", "JPEG", "JSON", "PDF"],
  };
}
const bill: Layer = {
  ...t(
    "Currency, discount %, tax %, then item|quantity|price",
    "USD\n5\n8\nSite survey|2|350\nPlanting plan|1|850\nInstallation|3|240",
    44,
    300,
    15,
    false,
    ink,
    "Courier New",
  ),
  kind: "bill",
};
const originalDesigns = [
  design(
    "field-resume",
    "Field · Professional resume",
    "Career",
    "Minimalist",
    "A single-column CV for experienced researchers with selectable text, clear section headings and room for credentials.",
    595,
    842,
    page(
      t("Name", "Alex Morgan", 42, 44, 44, true),
      t(
        "Contact",
        "Field researcher   /   alex@example.com   /   Portland, OR",
        44,
        106,
      ),
      r(44, 155, 507, 4, ink),
      ...[
        [
          "Experience",
          "Senior researcher   /   Alder Lab   /   2022–Present\nLed twelve field studies on urban tree cover.\nBuilt a survey protocol adopted by four partner sites.\n\nResearch assistant   /   River Trust   /   2019–2022\nMapped erosion along 35 miles of riverbank.",
        ],
        ["Education", "MS Environmental Science   /   State University, 2019"],
        ["Projects", "Open Atlas   /   Published a bilingual field guide."],
        ["Skills", "Spatial analysis, technical writing, survey design"],
        ["Achievements", "Community science fellowship, 2024"],
        ["Certifications", "Wilderness first aid, 2025"],
      ].flatMap(([name, text], i) => {
        const y = i ? 318 + 78 * i : 188;
        return [
          caps(name!.toUpperCase(), 44, y),
          t(name!, text!, 44, y + 24, 15),
        ];
      }),
    ),
  ),
  design(
    "scope-proposal",
    "Scope · Project proposal",
    "Business",
    "Corporate",
    "Present a client brief, deliverables, timeline and approval terms for a design commission.",
    595,
    842,
    page(
      r(0, 0, 595, 204, ink),
      caps("NORTH STUDIO     /     PROPOSAL  04", 40, 36, lime),
      serif("Project", "A garden for all", 40, 90, 54, paper),
      ...["Brief", "Scope", "Delivery", "Approval"].flatMap((s, i) => [
        r(40, 246 + i * 124, 512, 2, mist),
        caps("0" + (i + 1) + "   " + s, 40, 268 + i * 124),
        t(
          s,
          [
            "Transform the library courtyard into an\naccessible reading garden for families.",
            "Site audit and planting plan\nTwo concept reviews with the trustees",
            "May   /   Community workshop\nJune  /   Drawings and final estimate",
            "Fee   /   $4,800 including revisions\nSign to approve   __________________",
          ][i]!,
          190,
          267 + i * 124,
          16,
        ),
      ]),
      caps(
        "NORTH STUDIO     /     HELLO@EXAMPLE.COM                                     01",
        40,
        782,
      ),
    ),
  ),
  design(
    "ledger-invoice",
    "Ledger · Service invoice",
    "Finance",
    "Monochrome",
    "Bill by quantity and unit price with a percentage discount applied before tax and an itemized balance.",
    595,
    842,
    page(
      t("Document", "Invoice", 42, 38, 48, true),
      t("Reference", "INV  /  024\n12 May 2026", 408, 50, 16, true),
      r(44, 128, 505, 2, ink),
      caps("FROM", 44, 162),
      t("Company", "North Studio\nhello@example.com", 44, 192),
      caps("BILL TO", 320, 162),
      t("Customer", "Alder Library\naccounts@example.com", 320, 192),
      r(40, 288, 515, 42, mist),
      bill,
      caps("PAYMENT TERMS", 44, 722),
      t(
        "Terms",
        "Due within 30 days. Please include the invoice number.",
        44,
        750,
      ),
    ),
  ),
  design(
    "canopy-pitch",
    "Canopy · Startup pitch deck",
    "Presentations",
    "Modern",
    "Pitch a neighborhood shade service with a problem statement, operating plan and funding request.",
    960,
    540,
    night(
      r(590, 70, 380, 380, lime, true),
      r(686, 170, 186, 186, ink, true),
      caps("SEED ROUND     /     01", 58, 55, paper),
      t("Venture", "Canopy", 50, 160, 112, true, paper),
      t("Mission", "Cooler streets, block by block.", 58, 330, 30, false, lime),
    ),
    page(
      caps("02     /     THE PROBLEM", 58, 55),
      serif("Problem", "Bus stops get hot.", 55, 142, 84),
      r(60, 315, 78, 10),
      t(
        "Evidence",
        "Riders wait on exposed pavement. Our pilot pairs\nportable shade with public temperature sensors.",
        58,
        365,
        29,
      ),
    ),
    page(
      caps("03     /     THE PILOT", 58, 55),
      ...["Map", "Install", "Measure"].flatMap((s, i) => [
        r(55 + i * 290, 134, 270, 330, i === 1 ? lime : mist),
        t("Stage", s, 76 + i * 290, 180, 39, true),
        t(
          "Action",
          [
            "Identify ten\nexposed stops.",
            "Fit modular\nshade panels.",
            "Compare midday\ntemperatures.",
          ][i]!,
          76 + i * 290,
          320,
          22,
        ),
      ]),
    ),
    night(
      caps("04     /     THE ASK", 58, 55, lime),
      t("Goal", "$60,000", 50, 108, 132, true, lime),
      t(
        "Budget",
        "Fabrication   /   $40k         Installation   /   $15k         Evaluation   /   $5k",
        58,
        316,
        24,
        false,
        paper,
      ),
      t(
        "Contact",
        "Join the pilot     >     pilot@example.com",
        58,
        438,
        26,
        true,
        paper,
      ),
    ),
  ),
  design(
    "orbit-post",
    "Orbit · Instagram launch post",
    "Social",
    "Creative",
    "Announce a record release with oversized lettering and concentric vinyl artwork in a square feed graphic.",
    1080,
    1080,
    night(
      ...[840, 752, 664, 576, 488, 400, 312].map((d, i) =>
        r(720 - d / 2, 620 - d / 2, d, d, i % 2 ? ink : lime, true),
      ),
      r(680, 580, 80, 80, ink, true),
      t("Artist", "HALO", 48, 30, 238, true, paper),
      t("Release", "NEW\nEP", 64, 404, 92, true, lime),
      t("Date", "OUT\n08.16", 64, 874, 54, true, paper),
    ),
  ),
  design(
    "week-map",
    "Week map · Weekly planner",
    "Planners",
    "Minimalist",
    "Plan seven days around one priority and keep a separate space for next week.",
    792,
    612,
    page(
      t("Week", "Week of 12 May", 32, 24, 36, true),
      t("Goal", "Priority   /   Finish site drawings", 420, 39, 18),
      ...[
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
        "Next week",
      ].flatMap((s, i) => {
        const x = 32 + (i % 4) * 184,
          y = i < 4 ? 104 : 346;
        return [
          r(x, y, 174, 228, i === 7 ? lime : mist),
          caps(s, x + 14, y + 16),
          ...[1, 2, 3, 4, 5].map((j) =>
            r(x + 14, y + 24 + j * 35, 146, 1, paper),
          ),
          t(
            s,
            i === 0 ? "09:00   Site visit" : i === 4 ? "Send draft" : "",
            x + 14,
            y + 39,
            15,
          ),
        ];
      }),
    ),
  ),
  design(
    "times-lab",
    "Times lab · Multiplication worksheet",
    "Education",
    "Academic",
    "Practice multiplication in a twelve-question grid and check work with a separate printable answer key.",
    612,
    792,
    ...[false, true].map((key) =>
      page(
        caps(
          key ? "TEACHER   /   ANSWER KEY" : "MATHEMATICS   /   PRACTICE",
          42,
          40,
        ),
        serif("Title", "Multiplication", 42, 82, 48),
        t(
          "Student",
          "Name ____________________      Date __________",
          42,
          170,
          18,
        ),
        ...Array.from({ length: 12 }, (_, i) => {
          const a = 3 + (i % 6),
            b = 4 + (i % 5),
            x = 44 + (i % 3) * 180,
            y = 242 + Math.floor(i / 3) * 126;
          return [
            r(x, y, 160, 96, key ? lime : mist),
            t(
              "Question " + (i + 1),
              a + " × " + b + " = " + (key ? a * b : "___"),
              x + 14,
              y + 30,
              22,
              true,
            ),
          ];
        }).flat(),
      ),
    ),
  ),
  design(
    "honours-award",
    "Honours · Achievement certificate",
    "Certificates",
    "Elegant",
    "Recognize a course graduate with a framed landscape award, completion date and signature line.",
    842,
    595,
    page(
      r(18, 18, 806, 559, ink),
      r(22, 22, 798, 551, paper),
      r(650, 68, 108, 108, lime, true),
      serif("Seal", "A", 679, 78, 70),
      caps("ALDER   /   SCHOOL OF DESIGN", 74, 86),
      serif("Award", "Certificate of achievement", 72, 158, 46),
      t("Caption", "Presented to", 76, 252, 18),
      serif("Recipient", "Jordan Ellis", 72, 286, 62),
      t(
        "Course",
        "For completing the field illustration intensive",
        76,
        389,
        22,
      ),
      r(76, 484, 280, 1, ink),
      caps("PROGRAM DIRECTOR", 76, 504),
      caps("12 JUNE 2026", 602, 504),
    ),
  ),
  design(
    "open-press",
    "Open press · Event poster",
    "Posters",
    "Editorial",
    "Promote a printmaking workshop with a bold type stack and a tear-off-style registration strip.",
    595,
    842,
    {
      background: lime,
      layers: [
        caps("INK CLUB    /    PUBLIC WORKSHOP", 34, 32),
        t("Headline", "OPEN\nPRESS", 24, 76, 136, true),
        ...Array.from({ length: 7 }, (_, i) =>
          r(34 + i * 76, 438, 64, 140, ink, true),
        ),
        t("Date", "SAT  14 JUN     /     11–4", 34, 620, 38, true),
        r(0, 720, 595, 122, ink),
        t(
          "Venue",
          "Studio 4   ·   River Street\nBook a seat at ink@example.com",
          36,
          744,
          23,
          true,
          paper,
        ),
      ],
    },
  ),
  design(
    "pantry-card",
    "Pantry · Recipe card",
    "Lifestyle",
    "Elegant",
    "Record ingredients and method side by side on a six-by-four inch kitchen card.",
    432,
    288,
    page(
      serif("Dish", "Lemon dressing", 20, 16, 29),
      t("Yield", "5 MIN   /   SERVES 4", 288, 28, 11, true),
      r(20, 70, 392, 2, ink),
      r(18, 92, 162, 174, mist),
      caps("INGREDIENTS", 30, 108),
      t(
        "List",
        "1 lemon\n3 tbsp olive oil\n1 tsp mustard\nPinch of salt",
        30,
        146,
        14,
      ),
      caps("METHOD", 200, 108),
      t(
        "Method",
        "Zest and juice the lemon.\nWhisk in the mustard.\nAdd oil in a slow stream.\nSeason just before serving.",
        200,
        146,
        14,
      ),
    ),
  ),
  design(
    "fold-contact",
    "Fold · Business card",
    "Branding",
    "Modern",
    "Pair a compact studio monogram with direct contact details on a standard US business card.",
    252,
    144,
    night(
      r(14, 14, 64, 116),
      t("Mark", "F.", 24, 36, 44, true),
      t("Name", "Mira Chen", 92, 24, 19, true, paper),
      t("Role", "Spatial designer", 92, 52, 11, false, lime),
      t(
        "Contact",
        "mira@example.com\n+1 202 555 0142",
        92,
        90,
        11,
        false,
        paper,
      ),
    ),
  ),
  design(
    "folio-graduate",
    "Folio · Graduate CV",
    "Career",
    "Editorial",
    "Lead with training and a project portfolio when applying for a first design role.",
    612,
    792,
    page(
      r(0, 0, 212, 792, mist),
      r(26, 38, 84, 84, ink, true),
      serif("Initials", "JK", 43, 53, 38, lime),
      t("Name", "Jules\nKim", 26, 158, 44, true),
      t("Role", "Product designer", 28, 284, 16),
      ...["CONTACT", "SKILLS", "LANGUAGES"].flatMap((s, i) => [
        caps(s, 28, 394 + 109 * i),
        t(
          s,
          [
            "jk@example.com\nAustin, Texas",
            "Prototyping\nUser research",
            "English\nKorean",
          ][i]!,
          28,
          427 + 109 * i,
          15,
        ),
      ]),
      ...["Education", "Selected work", "Experience", "Recognition"].flatMap(
        (s, i) => [
          serif("Section", s, 246, 46 + i * 176, 31),
          r(246, 96 + i * 176, 324, 2, ink),
          t(
            s,
            [
              "BA Industrial Design, 2026\nState College of Art\nThesis on repairable furniture",
              "Latch   /   2025\nBuilt a modular stool from offcuts.\nTested joints with six makers.",
              "Intern   /   Oak Works, 2025\nDocumented assembly tasks and\nredesigned the repair guide.",
              "Campus design prize, 2025\nMaterials lab fellowship, 2024",
            ][i]!,
            246,
            118 + i * 176,
            16,
          ),
        ],
      ),
    ),
  ),
  design(
    "standup-agenda",
    "Standup · Meeting agenda",
    "Business",
    "Modern",
    "Timebox a project kickoff, capture decisions and assign owners before the meeting ends.",
    792,
    612,
    page(
      r(0, 0, 238, 612, ink),
      caps("TEAM MEETING", 26, 38, lime),
      t("Meeting", "Project\nkickoff", 22, 98, 45, true, paper),
      t("Date", "04 SEP\n10:00–10:45", 26, 306, 24, true, lime),
      t("Location", "Room 3\nFacilitator   /   Noa", 26, 506, 16, false, paper),
      caps("TIME", 272, 48),
      caps("TOPIC", 380, 48),
      caps("LEAD", 676, 48),
      ...["10:00", "10:05", "10:20", "10:35"].flatMap((s, i) => [
        r(272, 84 + i * 72, 482, 1, ink),
        t("Start", s, 272, 103 + i * 72, 17),
        t(
          "Topic",
          [
            "Welcome and outcomes",
            "Scope and dependencies",
            "Risks and constraints",
            "Assign next actions",
          ][i]!,
          380,
          103 + i * 72,
          17,
          true,
        ),
        t("Lead", ["Noa", "Ari", "Lee", "Noa"][i]!, 676, 103 + i * 72, 17),
      ]),
      r(272, 398, 482, 166, mist),
      caps("DECISIONS   /   OWNER   /   DUE", 292, 418),
      t("Decisions", "Book a site visit   /   Ari   /   09 Sep", 292, 468),
    ),
  ),
  design(
    "estimate-print",
    "Imprint · Print quotation",
    "Finance",
    "Corporate",
    "Quote production runs with quantities, unit prices, tax, validity dates and client acceptance.",
    612,
    792,
    page(
      r(32, 30, 548, 100, lime),
      t("Company", "Imprint", 50, 50, 38, true),
      t("Quote", "QUOTATION\nQ–081", 428, 55, 18, true),
      t(
        "Customer",
        "Prepared for   /   Maple Books\nValid through 31 July 2026",
        48,
        158,
        17,
      ),
      r(48, 234, 514, 3, ink),
      {
        ...bill,
        x: 48,
        y: 260,
        value:
          "GBP\n0\n0\nBooklets|200|3.75\nProof copies|4|8.50\nDelivery|1|24",
      },
      r(48, 620, 514, 1, ink),
      t(
        "Terms",
        "Lead time   /   12 business days after proof approval\nDeposit   /   50% on acceptance",
        48,
        640,
        15,
      ),
      t(
        "Approval",
        "Accepted by ____________________      Date __________",
        48,
        718,
        17,
        true,
      ),
    ),
  ),
  design(
    "night-class",
    "Night class · Astronomy lesson",
    "Presentations",
    "Academic",
    "Teach lunar phases through an illustrated question, a four-stage sequence and a classroom observation exercise.",
    960,
    540,
    night(
      r(580, 70, 396, 396, paper, true),
      r(520, 42, 390, 390, ink, true),
      caps("SCIENCE   /   UNIT 02", 48, 46, lime),
      serif(
        "Question",
        "Why does the\nMoon change\nshape?",
        44,
        102,
        76,
        paper,
      ),
      t("Objective", "Trace the lunar cycle.", 48, 446, 22, false, lime),
    ),
    night(
      t("Title", "One orbit, changing light", 46, 40, 46, true, paper),
      ...["New moon", "First quarter", "Full moon", "Last quarter"]
        .flatMap((s, i) => [
          r(68 + 220 * i, 182, 148, 148, paper, true),
          ...(i === 2
            ? []
            : [r(69 + 220 * i, 183, i === 0 ? 146 : 73, 146, ink, i === 0)]),
          t("Phase", s, 68 + 220 * i, 370, 21, true, lime),
        ])
        .map((l) =>
          l.kind === "rect" && l.x > 650 ? { ...l, x: l.x + 73 } : l,
        ),
      t(
        "Caption",
        "Sunlight illuminates half the Moon. We see different portions as it orbits Earth.",
        48,
        456,
        20,
        false,
        paper,
      ),
    ),
    page(
      caps("FIELDWORK   /   03", 48, 44),
      serif("Activity", "Keep a Moon diary", 44, 98, 72),
      ...[
        "Sketch the Moon when visible.",
        "Record the date and time.",
        "Compare drawings after a week.",
      ].flatMap((s, i) => [
        r(50, 248 + 80 * i, 48, 48, lime, true),
        t("Step", String(i + 1), 67, 256 + 80 * i, 21, true),
        t("Instruction", s, 126, 252 + 80 * i, 26),
      ]),
    ),
  ),
  design(
    "fresh-thumbnail",
    "Fresh · YouTube thumbnail",
    "Social",
    "Modern",
    "Frame a cooking tutorial with a short headline, episode number and oversized citrus motif in 16:9.",
    1280,
    720,
    {
      background: lime,
      layers: [
        r(710, 52, 606, 606, ink, true),
        r(746, 88, 534, 534, paper, true),
        ...Array.from({ length: 8 }, (_, i) => ({
          ...r(1013, 355, 254, 12, ink),
          angle: i * 45 - 180,
        })),
        r(962, 304, 102, 102, lime, true),
        t("Series", "PANTRY LAB      /      07", 54, 46, 38, true),
        t("Headline", "ZEST\n101", 40, 112, 222, true),
        t("Subtitle", "Three ways to use a lemon", 56, 610, 43),
      ],
    },
  ),
  design(
    "streak-log",
    "Streak · Habit tracker",
    "Planners",
    "Monochrome",
    "Track five routines for two weeks and reflect on missed days with a printable check grid.",
    842,
    595,
    page(
      serif("Title", "Small steps", 36, 24, 48),
      t("Start", "Start date  ______________", 574, 52, 16),
      ...Array.from({ length: 14 }, (_, i) =>
        t("Day", String(i + 1), 256 + i * 39, 126, 14, true),
      ),
      ...[
        "Read ten pages",
        "Walk outdoors",
        "Cook at home",
        "Write a page",
        "Stretch",
      ].map((s, i) => t("Habit", s, 38, 168 + i * 52, 17, true)),
      ...Array.from({ length: 14 }, (_, j) =>
        r(248 + j * 39, 162, 30, 238, mist),
      ),
      ...Array.from({ length: 4 }, (_, i) =>
        r(248, 192 + i * 52, 537, 22, paper),
      ),
      r(38, 448, 758, 2, ink),
      caps("WHAT HELPED?", 38, 478),
      t("Reflection", "", 38, 508, 17),
      caps("ONE CHANGE FOR NEXT WEEK", 424, 478),
      t("Next step", "", 424, 508, 17),
    ),
  ),
  design(
    "botany-cards",
    "Botany · Vocabulary flashcards",
    "Education",
    "Minimalist",
    "Print and cut four fold-over study cards pairing plant structures with their functions.",
    595,
    842,
    page(
      caps(
        "PLANT SCIENCE    /    CUT ALONG ROWS, FOLD DOWN THE CENTER",
        32,
        32,
      ),
      ...["Root", "Stem", "Leaf", "Flower"].flatMap((s, i) => [
        r(32, 82 + i * 182, 265, 164, i % 2 ? mist : lime),
        r(297, 82 + i * 182, 266, 164, mist),
        r(297, 82 + i * 182, 1, 164, ink),
        serif("Term", s, 54, 136 + i * 182, 38),
        t(
          "Definition",
          [
            "Anchors the plant and\nabsorbs water and minerals.",
            "Supports leaves and carries\nwater and nutrients.",
            "Uses light to make sugars\nthrough photosynthesis.",
            "Contains reproductive\nstructures of a flowering plant.",
          ][i]!,
          321,
          134 + i * 182,
          15,
        ),
      ]),
    ),
  ),
  design(
    "vows-invitation",
    "Vows · Wedding invitation",
    "Certificates",
    "Luxury",
    "Invite guests to a wedding ceremony with a date, location, reception note and RSVP deadline.",
    360,
    504,
    night(
      r(28, 28, 304, 448, paper),
      r(30, 30, 300, 444, ink),
      caps("JOIN US TO CELEBRATE", 58, 66, lime),
      serif("Partner one", "Robin", 54, 112, 54, paper),
      serif("And", "&", 56, 180, 32, lime),
      serif("Partner two", "Ellis", 54, 220, 54, paper),
      r(58, 310, 240, 1, lime),
      t(
        "Details",
        "Saturday  /  12 June  /  4 pm\nThe Orchard, West Road\nDinner and dancing to follow",
        58,
        336,
        15,
        false,
        paper,
      ),
      t("RSVP", "RSVP by 01 May   /   hi@example.com", 58, 424, 12, true, lime),
    ),
  ),
  design(
    "counter-menu",
    "Counter · Café menu",
    "Posters",
    "Elegant",
    "Display a short brunch menu with two courses, prices, ingredients and service hours.",
    595,
    842,
    page(
      serif("Cafe", "Counter", 42, 28, 76),
      caps("BRUNCH     /     9–2", 396, 76),
      r(44, 142, 505, 4, ink),
      ...["Kitchen", "Drinks"].flatMap((s, j) =>
        [
          r(44, 184 + j * 302, 122, 42, lime),
          t("Section", s, 56, 192, 20, true),
          ...Array.from({ length: 3 }, (_, i) => {
            const n = j * 3 + i,
              y = 246 + j * 302 + i * 70;
            return [
              t(
                "Item",
                [
                  "Rye toast",
                  "Baked eggs",
                  "Oat bowl",
                  "Filter coffee",
                  "Iced tea",
                  "Citrus soda",
                ][n]!,
                46,
                y,
                18,
                true,
              ),
              t(
                "Ingredients",
                [
                  "Whipped feta, tomatoes, basil",
                  "Chard, lemon, sourdough",
                  "Berries, tahini, maple",
                  "Single origin, rotating roast",
                  "Peach and rosemary",
                  "Grapefruit and mint",
                ][n]!,
                46,
                y + 26,
                14,
              ),
              t(
                "Price",
                ["$8", "$12", "$9", "$4", "$5", "$6"][n]!,
                490,
                y,
                18,
                true,
              ),
            ];
          }).flat(),
        ].map((l) => (l.label === "Section" ? { ...l, y: l.y + j * 302 } : l)),
      ),
      r(44, 774, 505, 1, ink),
      caps("ASK OUR TEAM ABOUT ALLERGENS", 44, 792),
    ),
  ),
  design(
    "route-trip",
    "Route · Travel itinerary",
    "Lifestyle",
    "Creative",
    "Organize a rail day with scheduled stops, booking reminders and a packing checklist.",
    595,
    842,
    page(
      r(0, 0, 595, 176, ink),
      caps("RAIL JOURNAL    /    DAY 01", 42, 32, lime),
      t("Route", "Paris to Lyon", 38, 74, 54, true, paper),
      r(144, 228, 3, 345, ink),
      ...["07:30", "08:15", "10:20", "12:00"].flatMap((s, i) => [
        t("Time", s, 42, 222 + i * 110, 19, true),
        r(132, 222 + i * 110, 26, 26, lime, true),
        t(
          "Stop",
          ["Gare de Lyon", "Train departure", "Lyon Part-Dieu", "Lunch"][i]!,
          190,
          218 + i * 110,
          22,
          true,
        ),
        t(
          "Note",
          [
            "Pick up breakfast and find platform",
            "Coach 6   /   Seat 23",
            "Store luggage at the station",
            "Meet by the market entrance",
          ][i]!,
          190,
          254 + i * 110,
          16,
        ),
      ]),
      r(40, 666, 515, 126, mist),
      caps("PACK BEFORE LEAVING", 58, 686),
      t(
        "Checklist",
        "[  ] Tickets     [  ] ID     [  ] Charger     [  ] Water",
        58,
        732,
        17,
      ),
    ),
  ),
  design(
    "north-letter",
    "North · Studio letterhead",
    "Branding",
    "Corporate",
    "Send formal project correspondence with a studio mark, recipient block, subject line and contact footer.",
    595,
    842,
    page(
      r(44, 40, 52, 52, ink),
      t("Mark", "N", 55, 44, 32, true, lime),
      t("Organization", "North Studio", 112, 48, 24, true),
      t("Date", "04 May 2026", 436, 58, 14),
      t(
        "Recipient",
        "Avery Ellis\nLibrary Director\n42 Park Lane",
        46,
        162,
        16,
      ),
      t("Subject", "Garden design review", 44, 294, 28, true),
      t(
        "Body",
        "Dear Avery,\n\nThank you for sharing the site drawings. We will bring two\nplanting schemes to our next review, along with a revised\ncost estimate for the accessible path.\n\nPlease confirm whether the trustees can join us on 12 May.",
        46,
        368,
        16,
      ),
      serif("Sign-off", "Warm regards,", 46, 600, 22),
      t("Sender", "Mira Chen   /   Director", 46, 654, 16, true),
      r(44, 746, 505, 3, ink),
      caps("NORTH STUDIO     /     HELLO@EXAMPLE.COM", 46, 770),
    ),
  ),
];
/**
 * Utilora-made designs, unpublished on 2026-12-25 at the owner's request. They
 * and `templates-original-extra.ts` stay as engine test fixtures and to reserve
 * their ids. Do not add them back to `designs`.
 */
export const originalTemplateDesigns: Design[] = originalDesigns;
/** Published editable templates: imported designs only. */
export const designs: Design[] = acquiredDesigns;
export function project({
  id,
  width,
  height,
  pages,
  version,
}: Design): Project {
  return { id, width, height, pages, version };
}

/** Discovery only. No draft storage or user-provided values are read here. */
export function searchTemplates(query: string) {
  const needle = query.trim().toLowerCase();
  return designs
    .filter((d) =>
      [
        d.id,
        d.title,
        d.group,
        d.style,
        d.subcategory ?? "",
        d.author ?? "",
        d.license,
        ...d.tags,
        d.description,
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    )
    .map(({ pages, ...summary }) => ({ ...summary, pageCount: pages.length }));
}
export function templateSchema(id: string) {
  const design = designs.find((d) => d.id === id);
  if (!design) return undefined;
  return {
    project: project(design),
    fields: design.pages.flatMap((p, page) =>
      p.layers.flatMap((l, layer) =>
        l.kind === "text" || l.kind === "bill"
          ? [{ page, layer, label: l.label, kind: l.kind }]
          : [],
      ),
    ),
  };
}
