// Small helpers shared by the Utilora Tech collectors and build.
export const clean = (s) =>
  String(s ?? "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/[\u00a0\u200b\u2009]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
export const slugify = (s) =>
  clean(s)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\+/g, " plus ")
    .replace(/&/g, " and ")
    .replace(/['’″"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90)
    .replace(/-+$/, "");
export const key = (s) => slugify(s).replace(/-/g, "");
/** A positive number inside the range, or nothing. Zero means "not entered" in the sources. */
export const num = (v, min = 0, max = Infinity, digits = 3) => {
  const x =
    typeof v === "number"
      ? v
      : Number.parseFloat(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(x) && x > 0 && x >= min && x <= max
    ? Number(x.toFixed(digits))
    : undefined;
};
export const yes = (v) =>
  /^(yes|true)$/i.test(String(v))
    ? true
    : /^(no|false)$/i.test(String(v))
      ? false
      : undefined;
export const day = (v) =>
  /^\d{4}-\d{2}-\d{2}/.test(String(v)) && !/^(19[0-6]|0)/.test(String(v))
    ? String(v).slice(0, 10)
    : undefined;
export const none = (v) =>
  /^(n\/?a|none|null|undefined|unknown|-|)$/i.test(clean(v));
export const text = (v) => (none(v) ? undefined : clean(v));
export const words = (v, sep = /[,;]/) => {
  const l = [
    ...new Set(
      (Array.isArray(v) ? v : String(v ?? "").split(sep))
        .map(clean)
        .filter((x) => !none(x)),
    ),
  ];
  return l.length ? l : undefined;
};
export const title = (s) =>
  clean(s)
    .toLowerCase()
    .replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** Same key for the many spellings of one processor. */
export const cpuKey = (s) =>
  clean(s)
    .toLowerCase()
    .replace(/\((r|tm)\)|®|™/g, " ")
    .replace(/\b\d+(th|nd|rd|st) gen\b/g, " ")
    .replace(/@.*$/, " ")
    .replace(/\bw(ith)?\/? .*$/, " ")
    .replace(
      /\b(\d+|two|four|six|eight|twelve|sixteen|dual|quad|hexa|octa)[- ]core( processor)?\b/g,
      " ",
    )
    .replace(/\b(processor|cpu|apu|boxed)\b/g, " ")
    .replace(/\d+(\.\d+)? ?ghz/g, " ")
    .replace(/[^a-z0-9]+/g, "");
export const gpuKey = (s) =>
  clean(s)
    .toLowerCase()
    .replace(/\((r|tm)\)|®|™/g, " ")
    .replace(/\b(nvidia|amd|ati|intel|graphics)\b/g, " ")
    .replace(/\b\d+ ?gb\b/g, " ")
    .replace(/[^a-z0-9]+/g, "");
const COLOUR =
  "black|white|silver|gr[ae]y|red|blue|green|pink|gold|purple|orange|yellow|beige|brown|cyan|teal|lavender|mint|snow|rose|navy|ivory|cream|graphite|gunmetal|lilac|turquoise|magenta|champagne|charcoal|copper|bronze|obsidian|midnight|frost|arctic|sakura";
const COLOURS = new RegExp(
  `(^|[\\s(/,-])(?:(?:matte|glossy|dark|light|deep|space|jet|pure|classic|mystic) )?(?:${COLOUR})(?=$|[\\s)/,.-])`,
  "gi",
);
/** Names that differ only by colour describe one product. */
export const colourless = (s) =>
  clean(
    clean(s)
      .replace(COLOURS, "$1")
      .replace(/[\s/,-]*\((?:[\s/&,-]|and)*\)/g, " ")
      .replace(/\s[/&,-]+(?=\s|$)/g, " ")
      .replace(/[\s/&,-]+$/, ""),
  );
export const colourNames = (list) => {
  const l = words(list)
    ?.map((c) => title(c))
    .filter((c) => new RegExp(`^(${COLOUR})$`, "i").test(c));
  return l?.length ? l : undefined;
};
