/**
 * Subtitle parsing, editing and serialization for SRT and WebVTT.
 *
 * Timestamps are milliseconds. Text is never rendered as HTML here; the
 * workspace escapes it and warns about unsupported markup.
 */

export type SubtitleCue = {
  startMs: number;
  endMs: number;
  text: string;
  settings?: string;
};

const MAX_CUES = 2000;
const MAX_TEXT = 40_000;

/** Parse `HH:MM:SS,mmm`, `HH:MM:SS.mmm` or `MM:SS.mmm`. */
export function parseSubtitleTime(raw: string): number {
  const match = /^(?:(\d{1,3}):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/.exec(
    raw.trim(),
  );
  if (!match) throw new Error(`“${raw}” is not a subtitle timestamp.`);
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const millis = Number(match[4]!.padEnd(3, "0"));
  if (minutes > 59 || seconds > 59)
    throw new Error(`“${raw}” has an invalid time part.`);
  return ((hours * 60 + minutes) * 60 + seconds) * 1000 + millis;
}

const pad = (value: number, size = 2) => String(value).padStart(size, "0");

export function formatSrtTime(ms: number): string {
  const total = Math.max(0, Math.round(ms));
  return `${pad(Math.floor(total / 3_600_000))}:${pad(Math.floor((total % 3_600_000) / 60_000))}:${pad(Math.floor((total % 60_000) / 1000))},${pad(total % 1000, 3)}`;
}

export function formatVttTime(ms: number): string {
  return formatSrtTime(ms).replace(",", ".");
}

function splitBlocks(text: string): string[] {
  return text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
}

function finalizeCues(cues: SubtitleCue[]): SubtitleCue[] {
  if (cues.length === 0) throw new Error("No subtitle cues were found.");
  if (cues.length > MAX_CUES)
    throw new Error(`Keep subtitles under ${MAX_CUES} cues.`);
  let previousEnd = 0;
  return cues.map((cue, index) => {
    if (cue.endMs <= cue.startMs)
      throw new Error(`Cue ${index + 1} ends before it starts.`);
    if (cue.startMs < previousEnd)
      throw new Error(`Cue ${index + 1} overlaps the cue before it.`);
    previousEnd = cue.endMs;
    if (!cue.text.trim()) throw new Error(`Cue ${index + 1} has no text.`);
    return { ...cue, text: cue.text.trim() };
  });
}

export function parseSrt(text: string): SubtitleCue[] {
  if (text.length > MAX_TEXT) throw new Error("Subtitle file is too large.");
  const cues = splitBlocks(text).map((block, index) => {
    const lines = block.split("\n");
    const timeLine = lines.findIndex((line) => line.includes("-->"));
    if (timeLine < 0) throw new Error(`Block ${index + 1} has no timing line.`);
    const [startRaw, endRaw] = lines[timeLine]!.split("-->").map((part) =>
      part.trim(),
    );
    const body = lines
      .slice(timeLine + 1)
      .join("\n")
      .trim();
    return {
      startMs: parseSubtitleTime(startRaw!),
      endMs: parseSubtitleTime(endRaw!.split(/\s+/)[0]!),
      text: body,
    };
  });
  return finalizeCues(cues);
}

export function parseVtt(text: string): SubtitleCue[] {
  if (text.length > MAX_TEXT) throw new Error("Subtitle file is too large.");
  const withoutHeader = text.replace(/^\uFEFF?WEBVTT[^\n]*\n?/, "");
  const cues = splitBlocks(withoutHeader)
    .filter(
      (block) =>
        !/^NOTE\b/.test(block) &&
        !/^STYLE\b/.test(block) &&
        !/^REGION\b/.test(block),
    )
    .map((block, index) => {
      const lines = block.split("\n");
      const timeLine = lines.findIndex((line) => line.includes("-->"));
      if (timeLine < 0)
        throw new Error(`Block ${index + 1} has no timing line.`);
      const [startRaw, rest] = lines[timeLine]!.split("-->").map((part) =>
        part.trim(),
      );
      const [endRaw, ...settings] = rest!.split(/\s+/);
      return {
        startMs: parseSubtitleTime(startRaw!),
        endMs: parseSubtitleTime(endRaw!),
        text: lines
          .slice(timeLine + 1)
          .join("\n")
          .trim(),
        ...(settings.length ? { settings: settings.join(" ") } : {}),
      };
    });
  return finalizeCues(cues);
}

export function serializeSrt(cues: readonly SubtitleCue[]): string {
  return cues
    .map(
      (cue, index) =>
        `${index + 1}\n${formatSrtTime(cue.startMs)} --> ${formatSrtTime(cue.endMs)}\n${cue.text}\n`,
    )
    .join("\n");
}

export function serializeVtt(
  cues: readonly SubtitleCue[],
  style?: string,
): string {
  return [
    "WEBVTT",
    "",
    ...(style ? [`STYLE`, style, ""] : []),
    ...cues.flatMap((cue) => [
      `${formatVttTime(cue.startMs)} --> ${formatVttTime(cue.endMs)}${cue.settings ? ` ${cue.settings}` : ""}`,
      cue.text,
      "",
    ]),
  ].join("\n");
}

export function shiftCues(
  cues: readonly SubtitleCue[],
  deltaMs: number,
): SubtitleCue[] {
  const shifted = cues.map((cue) => ({
    ...cue,
    startMs: cue.startMs + deltaMs,
    endMs: cue.endMs + deltaMs,
  }));
  if (shifted.some((cue) => cue.startMs < 0))
    throw new Error("That shift would push a cue before zero.");
  return shifted;
}

export function scaleCues(
  cues: readonly SubtitleCue[],
  factor: number,
): SubtitleCue[] {
  if (!(factor > 0.1 && factor <= 10))
    throw new Error("Scale must be 0.1–10×.");
  return cues.map((cue) => ({
    ...cue,
    startMs: Math.round(cue.startMs * factor),
    endMs: Math.round(cue.endMs * factor),
  }));
}

export function cueStats(cues: readonly SubtitleCue[]): {
  cues: number;
  words: number;
  durationSec: number;
  averageCueSec: number;
  wordsPerMinute: number;
  longestCue: number;
} {
  const words = cues.reduce(
    (sum, cue) => sum + cue.text.trim().split(/\s+/).filter(Boolean).length,
    0,
  );
  const spoken = cues.reduce((sum, cue) => sum + (cue.endMs - cue.startMs), 0);
  const longest = Math.max(...cues.map((cue) => cue.endMs - cue.startMs));
  return {
    cues: cues.length,
    words,
    durationSec:
      Math.round((Math.max(...cues.map((cue) => cue.endMs)) / 1000) * 100) /
      100,
    averageCueSec: Math.round((spoken / cues.length / 1000) * 100) / 100,
    wordsPerMinute:
      spoken > 0 ? Math.round((words / (spoken / 60_000)) * 10) / 10 : 0,
    longestCue: Math.round(longest / 100) / 10,
  };
}

/** Practical issues for editors: overlaps, very short cues, fast reading. */
export function validateCues(cues: readonly SubtitleCue[]): string[] {
  const issues: string[] = [];
  cues.forEach((cue, index) => {
    const length = cue.endMs - cue.startMs;
    const words = cue.text.trim().split(/\s+/).filter(Boolean).length;
    if (length < 700)
      issues.push(`Cue ${index + 1} is on screen for under 0.7 s.`);
    if (length > 8000)
      issues.push(`Cue ${index + 1} is on screen for over 8 s.`);
    if (words > 0 && words / (length / 60_000) > 400)
      issues.push(`Cue ${index + 1} reads faster than 400 words per minute.`);
    if (cue.text.length > 160)
      issues.push(`Cue ${index + 1} is longer than 160 characters.`);
    if (/<[a-z][^>]*>/i.test(cue.text) && !/<(i|b|u)>/i.test(cue.text))
      issues.push(
        `Cue ${index + 1} contains markup that may not be supported.`,
      );
    if (index > 0 && cue.startMs < cues[index - 1]!.endMs)
      issues.push(`Cue ${index + 1} overlaps cue ${index}.`);
  });
  return issues;
}

export function retimeByRate(
  cues: readonly SubtitleCue[],
  rate: number,
): SubtitleCue[] {
  if (!(rate >= 0.25 && rate <= 4))
    throw new Error("Playback rate must be 0.25–4×.");
  return cues.map((cue) => ({
    ...cue,
    startMs: Math.round(cue.startMs / rate),
    endMs: Math.round(cue.endMs / rate),
  }));
}
