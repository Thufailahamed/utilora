import {
  Atom,
  BrickWall,
  BriefcaseBusiness,
  ChartColumn,
  ChartNoAxesCombined,
  CircuitBoard,
  HandCoins,
  House,
  Percent,
  PiggyBank,
  Pi,
  ReceiptText,
  Sun,
  TreePalm,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";

type Look = { tone: string; Icon: LucideIcon };
/** Icon and category tone of each Finance topic in the registry. */
const FINANCE: Record<string, Look> = {
  investing: { tone: "#0eac81", Icon: TrendingUp },
  loans: { tone: "#425bff", Icon: HandCoins },
  mortgages: { tone: "#ff6937", Icon: House },
  savings: { tone: "#da4b7d", Icon: PiggyBank },
  retirement: { tone: "#06a8dc", Icon: TreePalm },
  stocks: { tone: "#8656f5", Icon: ChartNoAxesCombined },
  "income-tax": { tone: "#c17d00", Icon: ReceiptText },
  business: { tone: "#425bff", Icon: BriefcaseBusiness },
  budgeting: { tone: "#0eac81", Icon: Wallet },
  percentages: { tone: "#da4b7d", Icon: Percent },
};
/** The same for the topics of the Calculators category. */
const CALCULATORS: Record<string, Look> = {
  mathematics: { tone: "#425bff", Icon: Pi },
  science: { tone: "#8656f5", Icon: Atom },
  engineering: { tone: "#06a8dc", Icon: CircuitBoard },
  construction: { tone: "#ff6937", Icon: BrickWall },
  statistics: { tone: "#da4b7d", Icon: ChartColumn },
  everyday: { tone: "#c17d00", Icon: Sun },
  finance: { tone: "#0eac81", Icon: HandCoins },
};
export const topicLook = (id: string) =>
  FINANCE[id] ?? CALCULATORS[id] ?? FINANCE.investing!;
/** The topic of a calculator, from its registry topics. */
export const topicOf = (topics: readonly string[], category = "finance") =>
  topics.find((id) =>
    category === "finance" ? id in FINANCE : id in CALCULATORS,
  ) ?? (category === "finance" ? "investing" : "mathematics");
