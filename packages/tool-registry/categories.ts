const divisions = [
  "PDF",
  "Image",
  "Video",
  "Audio",
  "Text",
  "Files",
  "Calculators",
  "Converters",
  "Developer",
  "Generators",
  "Studio",
  "Finance",
  "Learn",
  "Games",
  "Quizzes",
  "Templates",
  "Explore",
  "Career",
  "Daily",
  "Wellness",
  "Agents",
  "API",
  "Developers",
  "Workflows",
  "Workspace",
] as const;
export type CategoryId = Lowercase<(typeof divisions)[number]>;

export type CategoryGroupId =
  | "productivity"
  | "calculations"
  | "developer"
  | "creativity"
  | "education"
  | "everyday"
  | "internal";

export type CategoryPresentation = {
  id: string;
  name: string;
  description?: string;
};

export type CategoryDefinition = {
  id: CategoryId;
  slug: CategoryId;
  name: string;
  description: string;
  summary: string;
  group: CategoryGroupId;
  icon: string;
  color: string;
  localizationKey: string;
  parent: CategoryId | null;
  order: number;
  platforms: readonly ["web", "ios", "android"];
  published: boolean;
  featureFlags: string[];
  subcategories: CategoryPresentation[];
  taskGroups?: string[];
  template:
    | "standard"
    | "documents"
    | "images"
    | "calculators"
    | "developer"
    | "studio"
    | "games"
    | "templates"
    | "learning"
    | "discovery";
  seo: { title: string; description: string };
};

type CategorySeed = {
  name: string;
  description: string;
  summary: string;
  group: CategoryGroupId;
  color: string;
  subcategories: CategoryPresentation[];
  taskGroups?: string[];
  template?: CategoryDefinition["template"];
  parent?: CategoryId;
  published?: boolean;
};

const sub = (id: string, name: string, description?: string) => ({
  id,
  name,
  description,
});

const seeds: Record<CategoryId, CategorySeed> = {
  pdf: {
    name: "PDF",
    group: "productivity",
    color: "#565866",
    template: "documents",
    description:
      "Work with PDF documents in one place: convert, edit, organize, compress, extract and protect files as document tools become available.",
    summary: "Document conversion, editing and organization.",
    taskGroups: [
      "Convert",
      "Edit",
      "Organize",
      "Compress",
      "Extract",
      "Protect",
      "Inspect",
    ],
    subcategories: [
      sub("inspect", "Inspect", "Inspect PDF metadata, pages and previews."),
      sub("convert", "Convert", "Change PDFs to and from other formats."),
      sub("edit", "Edit", "Change text, pages and document details."),
      sub("organize", "Organize", "Merge, split and reorder pages."),
      sub("compress", "Compress", "Reduce document size."),
      sub("extract", "Extract", "Pull out text, images and data."),
      sub("protect", "Protect", "Add or remove passwords and permissions."),
    ],
  },
  image: {
    name: "Image",
    group: "productivity",
    color: "#ec4799",
    template: "images",
    description:
      "Convert, compress, resize, crop, edit, enhance, create and inspect images locally in your browser — with privacy-focused metadata tools and creator templates.",
    summary: "Convert, compress, edit, create and inspect images privately.",
    taskGroups: [
      "Convert",
      "Compress",
      "Resize",
      "Crop",
      "Edit",
      "Create",
      "Social",
      "Analyze",
      "Privacy",
    ],
    subcategories: [
      sub(
        "convert",
        "Convert",
        "Change image formats and encode to ICO or Base64.",
      ),
      sub(
        "resize",
        "Resize",
        "Change dimensions, DPI metadata, canvas and scale.",
      ),
      sub(
        "compress",
        "Compress",
        "Reduce file size by quality, format or target size.",
      ),
      sub("crop", "Crop", "Trim, reframe, pad and change aspect ratio."),
      sub(
        "edit",
        "Edit",
        "Adjust color, filters, text, borders, privacy and metadata.",
      ),
      sub(
        "creative",
        "Creative",
        "Build collages, watermarks, memes and combined images.",
      ),
      sub(
        "social",
        "Social",
        "Prepare social posts, thumbnails, favicons, grids and passport photos.",
      ),
      sub(
        "analyze",
        "Analyze",
        "Read metadata, extract palettes, compare images and OCR.",
      ),
      sub(
        "privacy",
        "Privacy",
        "Remove metadata and compare images before sharing.",
      ),
    ],
  },
  video: {
    name: "Video",
    group: "productivity",
    color: "#8656f5",
    template: "calculators",
    description:
      "Inspect video containers, plan trims and splits, estimate compression, design aspect ratios, build subtitles and optimize GIFs. Browser-side editing runs locally; nothing is uploaded.",
    summary: "Video inspection, editing plans, compression and GIF tools.",
    taskGroups: ["Inspect", "Trim and cut", "Compress", "Convert", "Effects"],
    subcategories: [
      sub("convert", "Convert", "GIF plans, subtitles and format checks."),
      sub(
        "compress",
        "Compress",
        "Resolution, bitrate, frame rate and target sizes.",
      ),
      sub(
        "edit",
        "Edit",
        "Trim, split, cut, merge, speed, loop and aspect ratio.",
      ),
      sub(
        "effects",
        "Effects",
        "Brightness, contrast, blur, watermark and text overlays.",
      ),
      sub("utilities", "Utilities", "Thumbnails, subtitles and GIF tools."),
      sub("inspect", "Inspect", "Read container, codec and metadata details."),
    ],
  },
  audio: {
    name: "Audio",
    group: "productivity",
    color: "#da4b7d",
    template: "calculators",
    description:
      "Trim, cut, merge, fade, normalize, EQ, denoise and analyze audio locally. WAV processing runs everywhere; browsers decode MP3, M4A, OGG and FLAC with Web Audio.",
    summary: "Audio editing, enhancement and analysis.",
    taskGroups: ["Edit", "Enhance", "Analyze", "Convert"],
    subcategories: [
      sub("convert", "Convert", "Sample rate, channels and bit depth."),
      sub(
        "edit",
        "Edit",
        "Trim, cut, split, merge, speed, pitch, reverse, loop and fades.",
      ),
      sub(
        "enhance",
        "Enhance",
        "Volume, normalize, EQ, denoise, compression and channels.",
      ),
      sub(
        "analyze",
        "Analyze",
        "Metadata, waveform, spectrum, tone and levels.",
      ),
    ],
  },
  text: {
    name: "Text",
    group: "productivity",
    color: "#ff6937",
    description:
      "Count, compare, transform and clean text. Count words and characters or compare two versions line by line in your browser.",
    summary: "Count, compare and refine writing.",
    subcategories: [
      sub("count", "Count", "Count words, characters and reading time."),
      sub("compare", "Compare", "Find additions, removals and changes."),
      sub("transform", "Transform", "Change case, layout and formatting."),
      sub("clean", "Clean", "Remove duplicates, whitespace and markup."),
      sub("analysis", "Analysis", "Statistics, readability and keywords."),
      sub(
        "case",
        "Case Conversion",
        "Uppercase, camelCase, snake_case and more.",
      ),
      sub(
        "cleaning",
        "Cleaning",
        "Normalize whitespace, markup, emoji and Unicode.",
      ),
      sub(
        "manipulation",
        "Manipulation",
        "Sort, reverse, split, join and replace.",
      ),
      sub(
        "extraction",
        "Extraction",
        "Pull emails, URLs, numbers and tags out of text.",
      ),
      sub("comparison", "Comparison", "Diff and similarity scoring."),
      sub(
        "encoding",
        "Encoding",
        "Binary, hexadecimal, code points and Morse.",
      ),
      sub(
        "writing",
        "Writing",
        "Markdown, slugs, Lorem Ipsum and speech plans.",
      ),
    ],
  },
  files: {
    name: "Files",
    group: "productivity",
    color: "#0eac81",
    description:
      "Inspect, convert and organize everyday files. Start by checking CSV structure, headers and missing values locally.",
    summary: "Understand and organize everyday files.",
    taskGroups: [
      "Inspect",
      "Convert",
      "Organize",
      "Extract",
      "Compress",
      "Protect",
    ],
    subcategories: [
      sub("inspect", "Inspect", "Understand file structure and contents."),
      sub("convert", "Convert", "Change file formats."),
      sub("organize", "Organize", "Rename, group and sort files."),
      sub("extract", "Extract", "Pull structured data from files."),
      sub("compress", "Compress", "Package and reduce files."),
      sub("protect", "Protect", "Encrypt or verify files."),
    ],
  },
  calculators: {
    name: "Calculators",
    group: "calculations",
    color: "#242424",
    template: "calculators",
    description:
      "Practical calculators for percentages, mathematics, science, engineering, construction, statistics and everyday work. Every calculator runs locally in your browser and shares one contract across the web app, API, MCP, SDKs and CLI.",
    summary: "Fast answers for everyday calculations.",
    taskGroups: [
      "Mathematics",
      "Science",
      "Engineering",
      "Finance",
      "Construction",
      "Statistics",
      "Everyday",
    ],
    subcategories: [
      sub("mathematics", "Mathematics", "Arithmetic, algebra and geometry."),
      sub("science", "Science", "Physics, chemistry and biology."),
      sub("engineering", "Engineering", "Units, loads and design checks."),
      sub("finance", "Finance", "Interest, loans, savings and returns."),
      sub("construction", "Construction", "Materials, areas and estimates."),
      sub("statistics", "Statistics", "Averages, spread and probability."),
      sub("everyday", "Everyday", "Percentages, tips, discounts and more."),
    ],
  },
  converters: {
    name: "Converters",
    group: "calculations",
    color: "#425bff",
    description:
      "Convert length, mass, temperature and other units with clear, dependable results. More measurement families are planned.",
    summary: "Convert units without the guesswork.",
    subcategories: [
      sub("length", "Length", "Meters, kilometers, miles, feet and inches."),
      sub("mass", "Mass", "Kilograms, grams, pounds and ounces."),
      sub("temperature", "Temperature", "Celsius, Fahrenheit and kelvin."),
      sub("data", "Data", "Bytes, kilobytes, megabytes and gigabytes."),
      sub("time", "Time", "Seconds, minutes, hours and days."),
      sub("area", "Area", "Square meters, feet and acres."),
      sub("volume", "Volume", "Liters, gallons and cups."),
      sub(
        "scientific",
        "Scientific",
        "Spectroscopy, electromagnetism, radiation and material properties.",
      ),
      sub(
        "electronics",
        "Electronics",
        "Electrical and electronic quantities.",
      ),
      sub(
        "engineering",
        "Engineering",
        "Mechanical, thermal and flow quantities.",
      ),
      sub(
        "construction",
        "Construction",
        "Land, materials, structural properties and application rates.",
      ),
      sub(
        "digital",
        "Digital",
        "Storage, bandwidth, number bases and timestamps.",
      ),
      sub(
        "cooking",
        "Cooking",
        "Recipe volumes, weights, ingredients and oven temperatures.",
      ),
      sub(
        "international",
        "International",
        "Sizes, paper, dates, numbers and time zones.",
      ),
      sub(
        "chemistry",
        "Chemistry",
        "Concentrations, fractions and chemical amounts.",
      ),
      sub(
        "design",
        "Design",
        "Pixels, print, typography, CSS and aspect ratios.",
      ),
      sub(
        "aviation",
        "Aviation",
        "Flight units, Mach number, coordinates and map scale.",
      ),
      sub(
        "currency",
        "Currency",
        "Exchange rates, minor units and currency formatting.",
      ),
      sub(
        "universal",
        "Universal",
        "Natural-language, multi-unit, batch and table conversion.",
      ),
    ],
  },
  developer: {
    name: "Developer",
    group: "developer",
    color: "#8656f5",
    template: "developer",
    description:
      "Format, validate, encode and hash data with developer utilities that also share the same contracts through the API, MCP, SDKs and CLI.",
    summary: "Developer utilities with an API behind them.",
    taskGroups: [
      "Format",
      "Validate",
      "Encode",
      "Decode",
      "Hash",
      "Generate",
      "Network",
      "API",
      "Database",
    ],
    subcategories: [
      sub("format", "Format", "Beautify and structure data."),
      sub("validate", "Validate", "Check syntax and schemas."),
      sub("encode", "Encode", "Represent data safely for transport."),
      sub("decode", "Decode", "Read encoded data back."),
      sub("hash", "Hash", "Create deterministic checksums."),
      sub("generate", "Generate", "Create identifiers and test data."),
      sub("network", "Network", "Work with URLs and HTTP data."),
      sub("api", "API", "Inspect requests, responses and schemas."),
      sub("database", "Database", "Inspect queries and structured data."),
      sub(
        "structured-data",
        "Structured data",
        "JSON, YAML, XML, schemas and type generation.",
      ),
      sub("code", "Code", "Formatting, minification and syntax highlighting."),
      sub("encoding", "Encoding", "Text, binary and token encodings."),
      sub(
        "crypto",
        "Cryptography",
        "Hashes, ciphers, keys, signatures and tokens.",
      ),
      sub(
        "web",
        "Web and CSS",
        "CSS generators, colors and responsive previews.",
      ),
      sub(
        "debugging",
        "Debugging",
        "Regexes, diffs, stack traces, cron and versions.",
      ),
      sub(
        "devops",
        "DevOps",
        "Containers, Kubernetes, Git, CI and configuration.",
      ),
    ],
  },
  generators: {
    name: "Generators",
    group: "developer",
    color: "#bafa45",
    description:
      "Generate QR codes, barcodes, passwords, colours, mock data, documents, worksheets and everyday printables. Every generator runs locally in your browser with clear previews and exports.",
    summary: "Create codes, data, documents and design assets.",
    subcategories: [
      sub("visual", "Codes & visuals", "QR codes and scannable visuals."),
      sub("identifiers", "Identifiers", "UUIDs and unique names."),
      sub("data", "Data", "Placeholder and sample data."),
      sub(
        "codes",
        "QR codes & barcodes",
        "QR payloads, barcodes and bulk codes.",
      ),
      sub(
        "random",
        "Random & secure",
        "Passwords, tokens, UUIDs and random values.",
      ),
      sub(
        "design",
        "Design assets",
        "Palettes, gradients, patterns, avatars and icons.",
      ),
      sub("naming", "Text & naming", "Lorem ipsum, names and word lists."),
      sub(
        "mock-data",
        "Mock data",
        "Synthetic datasets, tables and API responses.",
      ),
      sub(
        "documents",
        "Documents",
        "Invoices, letters, certificates and cards.",
      ),
      sub("education", "Education", "Worksheets, puzzles and study planners."),
      sub(
        "everyday",
        "Everyday",
        "Pickers, teams, wheels, dice and printables.",
      ),
    ],
  },
  studio: {
    name: "Creative studio",
    group: "creativity",
    color: "#8656f5",
    template: "studio",
    description:
      "Application-style creative workspaces for image, document and visual editing are being prepared. No studio editors are published yet.",
    summary: "Focused creative workspaces for bigger edits.",
    subcategories: [
      sub("image", "Image studio", "Layer, retouch and export images."),
      sub("document", "Document studio", "Compose and polish documents."),
      sub(
        "visual",
        "Visual builder",
        "Create diagrams, social graphics and boards.",
      ),
    ],
  },
  finance: {
    name: "Finance",
    group: "calculations",
    color: "#0eac81",
    template: "calculators",
    description:
      "Financial calculators for investing, loans, mortgages, savings, retirement, stocks, income, business and everyday money. Every calculation runs locally in your browser and shares one contract across the web app, API, MCP, SDKs and CLI.",
    summary: "Plan loans, savings, investments and everyday money decisions.",
    taskGroups: [
      "Investing",
      "Loans",
      "Property",
      "Savings",
      "Retirement",
      "Stocks",
      "Income",
      "Business",
      "Everyday",
    ],
    subcategories: [
      sub("investing", "Investing", "Growth, returns, fees and allocation."),
      sub("loans", "Loans", "Repayments, interest and amortization."),
      sub(
        "mortgages",
        "Mortgages & property",
        "Affordability, rental returns and real estate.",
      ),
      sub("savings", "Savings", "Growth, goals and emergency funds."),
      sub("retirement", "Retirement", "Projections, FIRE and withdrawals."),
      sub("stocks", "Stocks", "Dividends, valuation and portfolio analysis."),
      sub(
        "income-tax",
        "Salary & tax",
        "Pay, overtime, bonuses and income tax.",
      ),
      sub(
        "business",
        "Business",
        "Margins, break-even, unit economics and runway.",
      ),
      sub(
        "budgeting",
        "Budgeting",
        "Budgets, net worth, inflation and cost comparisons.",
      ),
      sub("percentages", "Percentages", "Discounts, tips, VAT and sales tax."),
    ],
  },
  learn: {
    name: "Learn",
    group: "education",
    color: "#425bff",
    template: "learning",
    description:
      "Interactive lessons, science simulations and study guides are in development. You can use the published converters and percentage calculator as study helpers today.",
    summary: "Interactive learning and study helpers.",
    taskGroups: ["Subjects", "Simulations", "Practice", "Study tools"],
    subcategories: [
      sub("mathematics", "Mathematics", "Numbers, algebra and geometry."),
      sub("science", "Science", "Physics, chemistry and biology."),
      sub("computing", "Computing", "Programming and digital literacy."),
      sub(
        "study-tools",
        "Study tools",
        "Published tools that help with coursework.",
      ),
    ],
  },
  games: {
    name: "Games",
    group: "education",
    color: "#ff6937",
    template: "games",
    description:
      "Quick browser games and brain breaks are planned for Utilora. No games are published yet, and no playable previews are shown before they exist.",
    summary: "Small games and brain breaks, when ready.",
    subcategories: [
      sub("puzzle", "Puzzle", "Logic and word puzzles."),
      sub("word", "Word", "Vocabulary and spelling games."),
      sub("numbers", "Numbers", "Mental math and number challenges."),
    ],
  },
  quizzes: {
    name: "Quizzes",
    group: "education",
    color: "#ec4799",
    template: "learning",
    description:
      "Knowledge quizzes and self-checks are in development. No quizzes are published yet.",
    summary: "Short quizzes for practice and curiosity.",
    subcategories: [
      sub("general", "General knowledge", "A little of everything."),
      sub("math", "Math", "Numbers and reasoning."),
      sub("science", "Science", "How the world works."),
    ],
  },
  templates: {
    name: "Templates",
    group: "creativity",
    color: "#06a8dc",
    template: "templates",
    description:
      "Edit document, business and creative templates locally in your browser.",
    summary: "Starting points you can edit and export.",
    subcategories: [
      sub("documents", "Documents", "Letters, resumes and proposals."),
      sub("business", "Business", "Plans, briefs and reports."),
      sub("creative", "Creative", "Social posts and visual layouts."),
    ],
  },
  explore: {
    name: "Explore",
    group: "education",
    color: "#242424",
    template: "discovery",
    description:
      "Explore every Utilora product division, see what is live today and discover the tools and collections you can use right now.",
    summary: "See everything Utilora is building in one place.",
    subcategories: [
      sub("live", "Live now", "Published tools and categories."),
      sub("in-development", "In development", "Divisions being prepared."),
    ],
  },
  career: {
    name: "Career",
    group: "everyday",
    color: "#425bff",
    description:
      "Resume, cover letter and job search utilities are planned. No career tools are published yet.",
    summary: "Practical help for job searches and career moves.",
    subcategories: [
      sub("resume", "Resume", "Build and review resumes."),
      sub("letters", "Cover letters", "Tailor applications."),
      sub("search", "Job search", "Organize roles and research."),
    ],
  },
  daily: {
    name: "Daily",
    group: "everyday",
    color: "#0eac81",
    template: "calculators",
    description:
      "Everyday utilities for time, productivity, calendars, travel, shopping, home, cooking, family, decisions and digital lists. Everything runs locally in your browser and your personal data stays on your device.",
    summary: "Everyday tools for time, plans, lists and life admin.",
    taskGroups: [
      "Time",
      "Planning",
      "Calendar",
      "Travel",
      "Shopping",
      "Home",
      "Cooking",
      "Family",
      "Decisions",
      "Digital",
    ],
    subcategories: [
      sub(
        "time",
        "Time and clocks",
        "Timers, stopwatches, alarms and work hours.",
      ),
      sub(
        "productivity",
        "Productivity",
        "Planners, boards, habits, goals and focus.",
      ),
      sub(
        "calendar",
        "Calendar and events",
        "Calendars, birthdays, holidays and ICS files.",
      ),
      sub("travel", "Travel", "Trips, packing, budgets, mileage and parking."),
      sub(
        "shopping",
        "Shopping",
        "Lists, unit prices, discounts and subscriptions.",
      ),
      sub(
        "household",
        "Household",
        "Inventory, maintenance, cleaning and utility costs.",
      ),
      sub(
        "cooking",
        "Cooking",
        "Meal plans, recipes, substitutions and pantry.",
      ),
      sub(
        "family",
        "Family and social",
        "Schedules, chores, gifts, parties and weddings.",
      ),
      sub(
        "decisions",
        "Decisions",
        "Matrices, pros and cons, pickers and rankings.",
      ),
      sub(
        "digital",
        "Digital lists",
        "Bookmarks, reading, watchlists and collections.",
      ),
    ],
  },
  wellness: {
    name: "Wellness",
    group: "everyday",
    color: "#da4b7d",
    description:
      "Habit, hydration and wellbeing trackers are planned. No wellness tools are published yet, and nothing here is medical advice.",
    summary: "Simple habits and everyday wellbeing helpers.",
    subcategories: [
      sub("habits", "Habits", "Routines and consistency."),
      sub("fitness", "Fitness", "Movement and activity notes."),
      sub("mindfulness", "Mindfulness", "Focus and reflection."),
    ],
  },
  agents: {
    name: "Agents",
    group: "internal",
    color: "#242424",
    description: "AI agent integration surface for local and remote MCP tools.",
    summary: "Agent and MCP integration surface.",
    subcategories: [],
  },
  api: {
    name: "API",
    group: "internal",
    color: "#425bff",
    description: "Versioned REST API surface.",
    summary: "Versioned REST API surface.",
    subcategories: [],
  },
  developers: {
    name: "Developers",
    group: "internal",
    color: "#8656f5",
    description: "Developer documentation and account tools.",
    summary: "Developer documentation and tooling.",
    subcategories: [],
  },
  workflows: {
    name: "Workflows",
    group: "internal",
    color: "#0eac81",
    description: "Sequential multi-step tool workflows.",
    summary: "Multi-step tool workflows.",
    subcategories: [],
  },
  workspace: {
    name: "Workspace",
    group: "internal",
    color: "#242424",
    description: "Local-first personal workspace.",
    summary: "Favorites, recents, saved work and settings.",
    subcategories: [],
  },
};

const active = new Set<CategoryId>([
  "pdf",
  "image",
  "video",
  "text",
  "files",
  "calculators",
  "converters",
  "developer",
  "generators",
  "finance",
  "daily",
  "audio",
]);

export const categoryGroups: {
  id: Exclude<CategoryGroupId, "internal">;
  name: string;
  description: string;
}[] = [
  {
    id: "productivity",
    name: "Productivity & files",
    description: "Work with documents, images, media, text and files.",
  },
  {
    id: "calculations",
    name: "Calculations & conversions",
    description: "Calculators, unit converters and everyday finance.",
  },
  {
    id: "developer",
    name: "Developer & AI",
    description: "Developer utilities, generators and agent-ready tools.",
  },
  {
    id: "creativity",
    name: "Creativity & design",
    description: "Creative workspaces and editable templates.",
  },
  {
    id: "education",
    name: "Education & discovery",
    description: "Learning, quizzes, games and product exploration.",
  },
  {
    id: "everyday",
    name: "Everyday life",
    description: "Career, daily and wellbeing helpers.",
  },
];

export const categories: CategoryDefinition[] = divisions.map((name, order) => {
  const id = name.toLowerCase() as CategoryId;
  const seed = seeds[id];
  return {
    id,
    slug: id,
    name,
    description: seed.description,
    summary: seed.summary,
    group: seed.group,
    icon: id,
    color: seed.color,
    localizationKey: `category.${id}`,
    parent: seed.parent ?? null,
    order,
    platforms: ["web", "ios", "android"] as const,
    published: active.has(id),
    featureFlags: [],
    subcategories: seed.subcategories,
    ...(seed.taskGroups ? { taskGroups: seed.taskGroups } : {}),
    template: seed.template ?? "standard",
    seo: {
      title: `${name} tools | Utilora`,
      description: seed.summary,
    },
  };
});

export const productCategories = categories.filter(
  (category) => category.group !== "internal",
);

export function isProductCategory(id: string): id is CategoryId {
  return productCategories.some((category) => category.id === id);
}
