// Crew photographs are captioned in whole sentences. This keeps the subject.
const CREW =
  /^(as seen |while |aboard |from |an? |one of |two of |some of |the |astronaut|cosmonaut|crew|expedition|nasa|flying|orbiting)[^.]*?\b(took|photographed|recorded|captured|snapped|shot|provided|used|exposed|acquired)\b\s+((this|the|an?)\s+)?((\w+[- ]){0,3}?(picture|image|photograph|photo|view|still|frame|shot)\s+(of|showing|featuring)\s+)?/i;
const LEAD =
  /^(this|an?|the)\s+(\S+\s+){0,4}?(image|picture|photo|photograph|view|frame|scene|photo\w*)\s+(of|shows|showing|features|featuring|depicts|captures|highlights)\s+/i;
const TAIL =
  /[,\s]+((is|are|was|were|us|can be|as)\s+)?(prominently\s+)?(featured|pictured|seen|photographed|captured|viewed|shown|visible|taken|recorded|observed|imaged|photo)\b.*$/i;
const STATION =
  /[,\s]+(as|from|by|while|during|aboard|below|beneath|on board)\s+(the|an?|one of|orbiting)?\s*(\w+\s+){0,3}?(international space station|space station|orbiting|orbital|iss\b|expedition|crew|station)\b.*$/i;

/** Returns the pictured subject, or undefined when the caption names none. */
export function subject(caption: string): string | undefined {
  let s = caption
    .replace(/[“”"]/g, "")
    .replace(/^\W*iss\d+\S*\s*\S?\([^)]*\)?\W*/i, "")
    .replace(/^[^\p{L}\d]+/u, "")
    .replace(/\s+/g, " ")
    // A full stop after a month or "St" does not end the sentence.
    .split(
      /(?<!\b(?:St|Mt|Ft|Jan|Feb|Mar|Apr|Aug|Sept?|Oct|Nov|Dec|U\.S|approx|[A-Z]))\.(?:\s|$)/,
    )[0]!;
  s = s.replace(CREW, "").replace(LEAD, "");
  s = s.replace(TAIL, "").replace(STATION, "");
  s = s.replace(/^(over|interesting \w+ of)\s+/i, "");
  s = s.replace(/[\s,;:–—-]+$/, "").trim();
  if (
    s.length < 4 ||
    /^(earth|crew earth|lunar|night\w* earth)?\s*(observations?|views?)\b/i.test(
      s,
    ) ||
    /^(this|that|it|they|he|she|image|picture|view|iss\d|by an?\b|in\b|\d{3} |as in|gmt|ehdc|frame of|\d+ ?mm|earth$|the earth$|almost vertical|because|when|while|with|in this|the international space station|international space station|the space station)/i.test(
      s,
    ) ||
    /expedition \d|crew ?member|astronaut|cosmonaut|\bfolder\b/i.test(s)
  )
    return undefined;
  s = s.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
  if (s.length <= 90) return s;
  // Prefer to stop at a comma instead of cutting through a phrase.
  const comma = s.slice(0, 90).lastIndexOf(",");
  return comma > 24
    ? s.slice(0, comma)
    : `${s.slice(0, 87).replace(/\s+\S*$/, "")}…`;
}
