import {
  AudioLines,
  Binary,
  Braces,
  CalendarDays,
  ChartLine,
  Clapperboard,
  Clock,
  Coins,
  Dices,
  Droplets,
  FileText,
  Files,
  FileType,
  FolderArchive,
  Gauge,
  Hash,
  Image as ImageIcon,
  KeyRound,
  Landmark,
  ListChecks,
  Mic,
  Music,
  Palette,
  Percent,
  PiggyBank,
  QrCode,
  Ruler,
  Scale,
  Scissors,
  Sigma,
  SquareFunction,
  SquareTerminal,
  Stamp,
  Sun,
  Text,
  Thermometer,
  Timer,
  Triangle,
  Type,
  Video,
  Volume2,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { getCategoryIcon, getToolIcon } from "@/lib/tool-icons";

const SETS: Record<string, LucideIcon[]> = {
  image: [ImageIcon, Palette, Scissors],
  pdf: [FileText, Files, Stamp],
  files: [FolderArchive, FileType, Hash],
  calculators: [Sigma, Percent, Triangle, SquareFunction],
  text: [Text, Type, Hash],
  developer: [Braces, SquareTerminal, Binary, KeyRound],
  generators: [QrCode, Dices, Palette, KeyRound],
  finance: [Coins, ChartLine, Percent, PiggyBank, Wallet, Landmark],
  daily: [Sun, Timer, CalendarDays, ListChecks, Clock],
  converters: [Ruler, Scale, Thermometer, Droplets, Gauge],
  audio: [Music, AudioLines, Mic, Volume2],
  video: [Video, Clapperboard, Scissors],
};

/** A tool's own icon, or one from its category's set when it has none. */
export function tileIcon(
  toolId: string,
  category: string,
  index: number,
): LucideIcon {
  const own = getToolIcon(toolId);
  if (own !== Wrench || toolId === "pdf_repair") return own;
  const set = SETS[category];
  return set ? set[index % set.length]! : getCategoryIcon(category);
}
