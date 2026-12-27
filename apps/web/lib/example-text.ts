/** File contents shorter than this are readable and stay as they are. */
const LONGEST_LIST = 32;
const LONGEST_BASE64 = 1000;

const count = (n: number) => n.toLocaleString("en-US");

/** Says what a field with file contents holds, or null for other fields. */
function fileNote(key: string, item: unknown) {
  if (key === "base64" && typeof item === "string")
    return item.length > LONGEST_BASE64
      ? `[file contents as base64 text; this example has ${count(item.length)} characters]`
      : null;
  if (key !== "bytes" || !(Array.isArray(item) || item instanceof Uint8Array))
    return null;
  return item.length > LONGEST_LIST
    ? `[file contents as a list of numbers from 0 to 255; this example has ${count(item.length)}]`
    : null;
}

/**
 * An example as JSON for people to read. File contents would fill a page with
 * megabytes of numbers, so a note says what belongs there. Only for display:
 * tools keep running with the real example.
 */
export function exampleText(value: unknown, indent?: number) {
  return JSON.stringify(shorten(value), null, indent);
}

export function shorten(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(shorten);
  if (!value || typeof value !== "object" || ArrayBuffer.isView(value))
    return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      fileNote(key, item) ?? shorten(item),
    ]),
  );
}
