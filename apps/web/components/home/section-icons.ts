import {
  Bot,
  CodeXml,
  Compass,
  Cpu,
  FileText,
  Gamepad2,
  House,
  Palette,
  Tag,
  Wrench,
  type LucideIcon,
} from "lucide-react";

/** One icon per section of the site, by section id. */
export const SECTION_ICONS: Record<string, LucideIcon> = {
  tools: Wrench,
  play: Gamepad2,
  tech: Cpu,
  deals: Tag,
  design: Palette,
  home: House,
  templates: FileText,
  discover: Compass,
  developers: CodeXml,
  agents: Bot,
};
