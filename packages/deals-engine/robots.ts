/** Says if the group for all robots allows one path. The longest rule wins, and Allow wins a tie. */
export function robotsAllow(robots: string, path: string) {
  let mine = false;
  let naming = false;
  let best = { length: -1, allow: true };
  for (const raw of robots.split(/\r?\n/)) {
    const m = /^\s*([a-z-]+)\s*:\s*([^#]*)/i.exec(raw);
    if (!m) continue;
    const key = m[1]!.toLowerCase();
    const value = m[2]!.trim();
    if (key === "user-agent") {
      mine = naming ? mine || value === "*" : value === "*";
      naming = true;
      continue;
    }
    naming = false;
    if (!mine || !value || (key !== "allow" && key !== "disallow")) continue;
    if (!ruleMatches(value, path)) continue;
    const allow = key === "allow";
    if (value.length > best.length || (value.length === best.length && allow))
      best = { length: value.length, allow };
  }
  return best.allow;
}
/** `*` stands for any text and a final `$` for the end. No pattern is built from the file. */
function ruleMatches(rule: string, path: string) {
  const ends = rule.endsWith("$");
  const parts = (ends ? rule.slice(0, -1) : rule).split("*");
  if (!path.startsWith(parts[0]!)) return false;
  let at = parts[0]!.length;
  for (const part of parts.slice(1)) {
    const found = path.indexOf(part, at);
    if (found < 0) return false;
    at = found + part.length;
  }
  return !ends || at === path.length || path.endsWith(parts.at(-1)!);
}
