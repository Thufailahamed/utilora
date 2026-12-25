import {
  AQUA,
  BLUE,
  GREEN,
  LIME,
  ORANGE,
  PINK,
  SKY,
  VIOLET,
  YELLOW,
} from "@/components/ui/drawn-icon";

/** Tile colors, shared with the drawn icons. */
const TONES = { AQUA, BLUE, GREEN, LIME, ORANGE, PINK, SKY, VIOLET, YELLOW };
export type Tone = keyof typeof TONES;

/** A tool tile set in type: what the tool does, in one to four characters. */
export function Glyph({ mark, tone }: { mark: string; tone: Tone }) {
  const length = [...mark].length;
  return (
    <svg className="pd-icon" viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="12" fill={TONES[tone]} />
      <text
        x="24"
        y="24.5"
        fill={tone === "BLUE" ? "#fff" : "#171716"}
        fontSize={length < 2 ? 28 : length < 3 ? 23 : length < 4 ? 17.5 : 13.5}
        fontWeight="680"
        letterSpacing="-0.04em"
        textAnchor="middle"
        dominantBaseline="central"
      >
        {mark}
      </text>
    </svg>
  );
}
