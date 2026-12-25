/** Group F: API and networking capabilities. */
import {
  ok,
  optionalNumber,
  optionalString,
  requireString,
  table,
} from "./core.ts";
import type { DeveloperInput, DeveloperOutput } from "./types.ts";

function parseIPv4Parts(host: string): number[] | null {
  const match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return null;
  const parts = match.slice(1).map(Number);
  if (parts.some((part) => part > 255)) return null;
  return parts;
}

function isPrivateIPv4Parts(parts: number[]) {
  const [a, b, c] = parts as [number, number, number, number];
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224 ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 192 && b === 0 && c === 2) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113)
  );
}

function parseIPv6Groups(host: string): number[] | null {
  let value = host.toLowerCase();
  const zone = value.indexOf("%");
  if (zone >= 0) value = value.slice(0, zone);
  if (!value.includes(":")) return null;
  const halves = value.split("::");
  if (halves.length > 2) return null;
  const parseSide = (side: string) => {
    if (!side) return [] as number[];
    const parts = side.split(":");
    const groups: number[] = [];
    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index]!;
      if (part.includes(".")) {
        if (index !== parts.length - 1) return null;
        const v4 = parseIPv4Parts(part);
        if (!v4) return null;
        groups.push((v4[0]! << 8) | v4[1]!, (v4[2]! << 8) | v4[3]!);
        continue;
      }
      if (!/^[0-9a-f]{1,4}$/.test(part)) return null;
      groups.push(Number.parseInt(part, 16));
    }
    return groups;
  };
  if (halves.length === 2) {
    const left = parseSide(halves[0]!);
    const right = parseSide(halves[1]!);
    if (!left || !right) return null;
    const missing = 8 - left.length - right.length;
    if (missing < 1) return null;
    return [...left, ...Array.from({ length: missing }, () => 0), ...right];
  }
  const groups = parseSide(value);
  return groups && groups.length === 8 ? groups : null;
}

function isPrivateHost(hostname: string) {
  let host = hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "");
  if (host.includes("%")) host = host.split("%")[0]!;
  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".home.arpa") ||
    host === "home.arpa"
  )
    return true;
  const v4 = parseIPv4Parts(host);
  if (v4) return isPrivateIPv4Parts(v4);
  if (host.includes(":")) {
    const groups = parseIPv6Groups(host);
    if (!groups) return true;
    const [first, second, third, fourth, fifth, sixth, seventh, eighth] =
      groups as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ];
    // Unspecified (::) and loopback (::1).
    if (groups.every((group) => group === 0)) return true;
    if (groups.slice(0, 7).every((group) => group === 0) && eighth <= 1)
      return true;
    // IPv4-compatible ::/96 and IPv4-mapped ::ffff:0:0/96 forms.
    if (groups.slice(0, 6).every((group) => group === 0)) return true;
    if (
      first === 0 &&
      second === 0 &&
      third === 0 &&
      fourth === 0 &&
      fifth === 0 &&
      sixth === 0xffff
    ) {
      const embedded = [
        (seventh >> 8) & 255,
        seventh & 255,
        (eighth >> 8) & 255,
        eighth & 255,
      ];
      return isPrivateIPv4Parts(embedded);
    }
    // Unique local fc00::/7, link-local fe80::/10, site-local fec0::/10.
    if ((first & 0xfe00) === 0xfc00) return true;
    if ((first & 0xffc0) === 0xfe80) return true;
    if ((first & 0xffc0) === 0xfec0) return true;
    // Multicast ff00::/8, NAT64 64:ff9b::/96 and Teredo 2001:0000::/32.
    if ((first & 0xff00) === 0xff00) return true;
    if (first === 0x0064 && second === 0xff9b) return true;
    if (first === 0x2001 && second === 0x0000) return true;
    // 6to4 2002::/16 may embed arbitrary IPv4; block to be conservative.
    if (first === 0x2002) return true;
    return false;
  }
  // Public DNS hostnames must contain a dot and a valid-looking label;
  // single-label intranet names are treated as private.
  return !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host);
}

export function validateHttpUrl(raw: string, allowData = false): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Enter a valid absolute URL.");
  }
  if (allowData && url.protocol === "data:") return url;
  if (url.protocol !== "http:" && url.protocol !== "https:")
    throw new Error("Only http and https URLs are allowed.");
  if (url.username || url.password)
    throw new Error("URLs with embedded credentials are not allowed.");
  if (isPrivateHost(url.hostname))
    throw new Error("Local and private destinations are blocked.");
  return url;
}

export function validateWebSocketUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Enter a valid WebSocket URL.");
  }
  if (url.protocol !== "ws:" && url.protocol !== "wss:")
    throw new Error("WebSocket URL must use ws: or wss:.");
  if (url.username || url.password)
    throw new Error("Credentials in WebSocket URLs are not allowed.");
  if (isPrivateHost(url.hostname))
    throw new Error("Local and private WebSocket destinations are blocked.");
  return url;
}

function parseHeaders(text: string): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const index = line.indexOf(":");
    if (index <= 0)
      throw new Error(`Invalid header line “${line}”. Use Name: value.`);
    const name = line.slice(0, index).trim();
    const value = line.slice(index + 1).trim();
    if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name))
      throw new Error(`Invalid header name “${name}”.`);
    if (/[\r\n]/.test(value))
      throw new Error("Header values cannot contain newlines.");
    headers[name] = value;
  }
  return headers;
}

export async function httpRequest(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const method = optionalString(input, "method", "GET").toUpperCase();
  if (
    !["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"].includes(
      method,
    )
  )
    throw new Error("Unsupported HTTP method.");
  const url = validateHttpUrl(requireString(input, "url", "URL", 2_000), true);
  const headers = parseHeaders(optionalString(input, "headers", ""));
  const body = optionalString(input, "body", "");
  const timeout = optionalNumber(input, "timeout", 10_000, 500, 30_000);
  const started = performance.now();
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      ...(method === "GET" || method === "HEAD" || !body ? {} : { body }),
      redirect: "manual",
      signal: AbortSignal.timeout(timeout),
    });
  } catch (cause) {
    throw new Error(
      `Request failed: ${cause instanceof Error ? cause.message : "network error"}. Browser requests are also subject to CORS.`,
    );
  }
  const elapsed = performance.now() - started;
  const responseHeaders = Object.fromEntries(response.headers.entries());
  const text =
    method === "HEAD" ? "" : (await response.text()).slice(0, 200_000);
  const output = `HTTP ${response.status} ${response.statusText}\nTime: ${elapsed.toFixed(0)} ms\n\n${text}`;
  return ok(
    output,
    "text",
    {
      status: response.status,
      statusText: response.statusText,
      durationMs: Number(elapsed.toFixed(1)),
      bytes: new TextEncoder().encode(text).length,
      redirected: response.type === "opaqueredirect",
    },
    {
      table: table(
        ["Response header", "Value"],
        Object.entries(responseHeaders),
      ),
      warnings: [
        "Browser requests are limited by CORS. A blocked request does not prove the server is down.",
        response.type === "opaqueredirect"
          ? "The server tried to redirect. Redirects are not followed automatically."
          : "",
      ].filter(Boolean),
    },
  );
}

const SECURITY_HEADERS = [
  "content-security-policy",
  "strict-transport-security",
  "x-content-type-options",
  "referrer-policy",
  "permissions-policy",
  "x-frame-options",
  "cross-origin-opener-policy",
];

export function httpHeaders(input: DeveloperInput): DeveloperOutput {
  const headers = parseHeaders(requireString(input, "input", "HTTP headers"));
  const normalized = Object.fromEntries(
    Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]),
  );
  const present = SECURITY_HEADERS.filter((name) => normalized[name]);
  const missing = SECURITY_HEADERS.filter((name) => !normalized[name]);
  const output = Object.entries(headers)
    .map(([key, value]) => `${key}: ${value}`)
    .join("\n");
  return ok(
    output || "(no headers)",
    "text",
    {
      headers: Object.keys(headers).length,
      securityHeadersPresent: present.length,
      securityHeadersMissing: missing.length,
    },
    {
      table: table(["Header", "Value"], Object.entries(headers)),
      warnings: missing.map((name) => `Missing security header: ${name}`),
    },
  );
}

function shellQuote(value: string): string {
  return `'${value.replaceAll("'", `'\\''`)}'`;
}

export function curlBuilder(input: DeveloperInput): DeveloperOutput {
  const method = optionalString(input, "method", "GET").toUpperCase();
  const url = requireString(input, "url", "URL", 2_000);
  const headers = parseHeaders(optionalString(input, "headers", ""));
  const body = optionalString(input, "body", "");
  const parts = ["curl", "-X", method];
  if (method !== "GET") parts.push("--fail-with-body");
  for (const [key, value] of Object.entries(headers))
    parts.push("-H", shellQuote(`${key}: ${value}`));
  if (body) parts.push("--data-raw", shellQuote(body));
  parts.push(shellQuote(url));
  return ok(parts.join(" \\\n  "), "bash", { method });
}

type CurlParts = {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string;
};

function parseCurl(command: string): CurlParts {
  const tokens: string[] = [];
  let current = "";
  let quote: string | null = null;
  for (let index = 0; index < command.length; index++) {
    const character = command[index]!;
    if (quote) {
      if (character === quote) quote = null;
      else if (character === "\\" && quote === '"') {
        current += command[index + 1] ?? "";
        index += 1;
      } else current += character;
    } else if (character === "'" || character === '"') quote = character;
    else if (/\s/.test(character)) {
      if (current) {
        tokens.push(current);
        current = "";
      }
    } else if (character === "\\") {
      // A backslash at the end of a line continues the command.
      if (/^\r?\n/.test(command.slice(index + 1, index + 3))) continue;
      current += command[index + 1] ?? "";
      index += 1;
    } else current += character;
  }
  if (current) tokens.push(current);
  if (tokens[0] !== "curl") throw new Error("Command must start with curl.");
  let method = "GET",
    url = "",
    body = "";
  const headers: Record<string, string> = {};
  for (let index = 1; index < tokens.length; index++) {
    const token = tokens[index]!;
    if (["-X", "--request"].includes(token))
      method = (tokens[++index] ?? "GET").toUpperCase();
    else if (["-H", "--header"].includes(token)) {
      const header = tokens[++index] ?? "";
      const colon = header.indexOf(":");
      if (colon > 0)
        headers[header.slice(0, colon).trim()] = header.slice(colon + 1).trim();
    } else if (
      ["-d", "--data", "--data-raw", "--data-binary"].includes(token)
    ) {
      body = tokens[++index] ?? "";
      if (method === "GET") method = "POST";
    } else if (!token.startsWith("-")) url = token;
  }
  if (!url) throw new Error("cURL command has no URL.");
  return { method, url, headers, body };
}

export function curlToJavascript(input: DeveloperInput): DeveloperOutput {
  const parts = parseCurl(requireString(input, "input", "cURL command"));
  const options = [
    `  method: ${JSON.stringify(parts.method)},`,
    Object.keys(parts.headers).length
      ? `  headers: ${JSON.stringify(parts.headers, null, 2).replace(/\n/g, "\n  ")},`
      : "",
    parts.body ? `  body: ${JSON.stringify(parts.body)},` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const code = `const response = await fetch(${JSON.stringify(parts.url)}, {\n${options}\n});\nif (!response.ok) throw new Error(\`HTTP \${response.status}\`);\nconst data = await response.text();\nconsole.log(data);`;
  return ok(code, "javascript", { method: parts.method });
}

export function curlToPython(input: DeveloperInput): DeveloperOutput {
  const parts = parseCurl(requireString(input, "input", "cURL command"));
  const hasHeaders = Object.keys(parts.headers).length > 0;
  const code = [
    "import requests",
    "",
    ...(hasHeaders
      ? [`headers = ${JSON.stringify(parts.headers, null, 4)}`]
      : []),
    `response = requests.${parts.method.toLowerCase()}(`,
    `    ${JSON.stringify(parts.url)},`,
    ...(hasHeaders ? ["    headers=headers,"] : []),
    ...(parts.body ? [`    data=${JSON.stringify(parts.body)},`] : []),
    "    timeout=10,",
    ")",
    "response.raise_for_status()",
    "print(response.text)",
  ].join("\n");
  return ok(code, "python", { method: parts.method });
}

const STATUS: Record<number, [string, string, boolean]> = {
  200: ["OK", "Success", false],
  201: ["Created", "Success", false],
  202: ["Accepted", "Success", false],
  204: ["No Content", "Success", false],
  301: ["Moved Permanently", "Redirect", false],
  302: ["Found", "Redirect", false],
  304: ["Not Modified", "Redirect", false],
  307: ["Temporary Redirect", "Redirect", false],
  308: ["Permanent Redirect", "Redirect", false],
  400: ["Bad Request", "Client error", false],
  401: ["Unauthorized", "Client error", false],
  403: ["Forbidden", "Client error", false],
  404: ["Not Found", "Client error", false],
  405: ["Method Not Allowed", "Client error", false],
  408: ["Request Timeout", "Client error", true],
  409: ["Conflict", "Client error", false],
  410: ["Gone", "Client error", false],
  418: ["I'm a teapot", "Client error", false],
  422: ["Unprocessable Content", "Client error", false],
  429: ["Too Many Requests", "Client error", true],
  500: ["Internal Server Error", "Server error", true],
  501: ["Not Implemented", "Server error", false],
  502: ["Bad Gateway", "Server error", true],
  503: ["Service Unavailable", "Server error", true],
  504: ["Gateway Timeout", "Server error", true],
};

export function httpStatus(input: DeveloperInput): DeveloperOutput {
  const code = optionalNumber(input, "code", 404, 100, 599);
  const key = Math.trunc(code);
  const found = STATUS[key];
  if (!found) throw new Error(`Status ${key} is not in the reference table.`);
  const [name, category, retryable] = found;
  return ok(
    `${key} ${name}\n${category}\nRetryable: ${retryable ? "usually yes, with backoff" : "no"}`,
    "text",
    {
      code: key,
      name,
      category,
      retryable,
    },
  );
}

const MIME: Record<string, string> = {
  html: "text/html",
  htm: "text/html",
  css: "text/css",
  js: "text/javascript",
  mjs: "text/javascript",
  json: "application/json",
  jsonld: "application/ld+json",
  xml: "application/xml",
  txt: "text/plain",
  md: "text/markdown",
  csv: "text/csv",
  tsv: "text/tab-separated-values",
  yaml: "application/yaml",
  yml: "application/yaml",
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  svg: "image/svg+xml",
  ico: "image/x-icon",
  woff: "font/woff",
  woff2: "font/woff2",
  ttf: "font/ttf",
  otf: "font/otf",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  zip: "application/zip",
  gz: "application/gzip",
  tar: "application/x-tar",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  wasm: "application/wasm",
};

export function mimeLookup(input: DeveloperInput): DeveloperOutput {
  const value = requireString(input, "input", "Extension or MIME type")
    .toLowerCase()
    .replace(/^\./, "");
  const byExtension = MIME[value];
  const reverse = Object.entries(MIME)
    .filter(([, mime]) => mime === value)
    .map(([ext]) => ext);
  if (!byExtension && reverse.length === 0)
    throw new Error(`No known MIME mapping for “${value}”.`);
  return ok(byExtension ?? reverse.map((ext) => `.${ext}`).join(", "), "text", {
    extension: byExtension ? value : (reverse[0] ?? ""),
    mime: byExtension ?? value,
  });
}

export function urlParse(input: DeveloperInput): DeveloperOutput {
  const url = new URL(requireString(input, "input", "URL", 4_000));
  const query = [...url.searchParams.entries()];
  const output = JSON.stringify(
    {
      href: url.href,
      protocol: url.protocol,
      username: url.username ? "(present)" : "",
      host: url.host,
      hostname: url.hostname,
      port: url.port,
      pathname: url.pathname,
      search: url.search,
      hash: url.hash,
      query: Object.fromEntries(query),
    },
    null,
    2,
  );
  return ok(
    output,
    "json",
    { queryParameters: query.length, hasCredentials: Boolean(url.username) },
    {
      table: table(
        ["Component", "Value"],
        Object.entries({
          protocol: url.protocol,
          host: url.host,
          pathname: url.pathname,
          search: url.search,
          hash: url.hash,
        }),
      ),
      warnings: url.username
        ? ["The URL contains credentials; they are hidden from the output."]
        : [],
    },
  );
}

export function queryBuilder(input: DeveloperInput): DeveloperOutput {
  const source = requireString(input, "input", "Query parameters");
  const params = new URLSearchParams();
  for (const line of source.split(/\r?\n|&/)) {
    if (!line.trim()) continue;
    const index = line.indexOf("=");
    if (index <= 0)
      throw new Error(`Invalid parameter “${line}”. Use key=value.`);
    params.append(line.slice(0, index).trim(), line.slice(index + 1));
  }
  const query = params.toString();
  const base = optionalString(input, "baseUrl", "");
  return ok(
    base ? `${base}${base.includes("?") ? "&" : "?"}${query}` : query,
    "text",
    {
      parameters: [...params.keys()].length,
    },
  );
}

function parseIPv4(raw: string): number {
  const parts = raw.trim().split(".");
  if (
    parts.length !== 4 ||
    parts.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255)
  )
    throw new Error("Invalid IPv4 address.");
  return parts.reduce((total, part) => total * 256 + Number(part), 0) >>> 0;
}
function ipv4String(value: number): string {
  const n = value >>> 0;
  return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
}
function ipv4Mask(prefix: number): number {
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32)
    throw new Error("IPv4 prefix must be 0–32.");
  return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
}
function ipv4Binary(value: number): string {
  return [value >>> 24, (value >>> 16) & 255, (value >>> 8) & 255, value & 255]
    .map((byte) => byte.toString(2).padStart(8, "0"))
    .join(".");
}

function ipv4Info(cidr: string) {
  const [address, prefixRaw] = cidr.split("/");
  const ip = parseIPv4(address!);
  const prefix = prefixRaw === undefined ? 32 : Number(prefixRaw);
  const mask = ipv4Mask(prefix);
  const network = (ip & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const total = 2 ** (32 - prefix);
  const usable = prefix >= 31 ? total : Math.max(0, total - 2);
  const first = prefix >= 31 ? network : network + 1;
  const last = prefix >= 31 ? broadcast : broadcast - 1;
  return {
    address: ipv4String(ip),
    prefix,
    mask: ipv4String(mask),
    network: ipv4String(network),
    broadcast: ipv4String(broadcast),
    first: ipv4String(first),
    last: ipv4String(last),
    usable,
    total,
    wildcard: ipv4String(~mask >>> 0),
    binary: ipv4Binary(network),
    private: isPrivateIPv4Parts(ipv4String(ip).split(".").map(Number)),
  };
}

function ipv4ToolOutput(
  info: ReturnType<typeof ipv4Info>,
  title: string,
): DeveloperOutput {
  return ok(
    `${title}\nCIDR: ${info.network}/${info.prefix}\nNetmask: ${info.mask}\nWildcard: ${info.wildcard}\nRange: ${info.first} – ${info.last}\nBroadcast: ${info.broadcast}\nUsable hosts: ${info.usable}\nTotal addresses: ${info.total}\nPrivate/reserved: ${info.private ? "yes" : "no"}`,
    "text",
    {
      network: info.network,
      prefix: info.prefix,
      netmask: info.mask,
      broadcast: info.broadcast,
      firstHost: info.first,
      lastHost: info.last,
      usableHosts: info.usable,
    },
  );
}

export function ipv4Subnet(input: DeveloperInput): DeveloperOutput {
  const cidr = optionalString(input, "cidr", "192.168.1.10/24");
  const info = ipv4Info(cidr);
  return ipv4ToolOutput(info, "IPv4 subnet");
}

export function ipv6Calculator(input: DeveloperInput): DeveloperOutput {
  const cidr = optionalString(input, "cidr", "2001:db8::1/64");
  const info = ipv6Info(cidr);
  return ok(
    `IPv6 address: ${info.address}\nExpanded: ${info.expanded}\nCompressed: ${info.compressed}\nPrefix: /${info.prefix}\nNetwork: ${info.network}/${info.prefix}\nLast address: ${info.last}\nAddresses: ${info.addresses}\nScope: ${info.scope}`,
    "text",
    {
      prefix: info.prefix,
      scope: info.scope,
      network: info.network,
    },
  );
}

function parseIPv6(raw: string): bigint {
  let text = raw.trim().toLowerCase();
  if (!text.includes(":")) throw new Error("Invalid IPv6 address.");
  if (text.includes(".")) {
    const lastColon = text.lastIndexOf(":");
    const v4 = parseIPv4(text.slice(lastColon + 1));
    text = `${text.slice(0, lastColon + 1)}${(v4 >>> 16).toString(16)}:${(v4 & 0xffff).toString(16)}`;
  }
  const [headRaw, tailRaw, extra] = text.split("::");
  if (extra !== undefined) throw new Error("IPv6 can contain only one ::.");
  const head = headRaw ? headRaw.split(":") : [];
  const tail = tailRaw ? tailRaw.split(":") : [];
  if (text.includes("::")) {
    if (head.length + tail.length > 8) throw new Error("Invalid IPv6 address.");
    const fill = Array(8 - head.length - tail.length).fill("0");
    text = [...head, ...fill, ...tail].join(":");
  } else if (head.length !== 8) throw new Error("IPv6 must have eight groups.");
  let result = 0n;
  for (const group of text.split(":")) {
    if (!/^[0-9a-f]{1,4}$/.test(group)) throw new Error("Invalid IPv6 group.");
    result = (result << 16n) | BigInt(Number.parseInt(group, 16));
  }
  return result;
}
function ipv6String(value: bigint): string {
  const groups = Array.from({ length: 8 }, (_, index) =>
    Number((value >> BigInt((7 - index) * 16)) & 0xffffn),
  );
  let bestStart = -1,
    bestLength = 0;
  for (let index = 0; index < 8;) {
    if (groups[index] !== 0) {
      index += 1;
      continue;
    }
    let end = index;
    while (end < 8 && groups[end] === 0) end += 1;
    if (end - index > bestLength) {
      bestStart = index;
      bestLength = end - index;
    }
    index = end;
  }
  if (bestLength < 2)
    return groups.map((group) => group.toString(16)).join(":");
  return `${groups
    .slice(0, bestStart)
    .map((group) => group.toString(16))
    .join(":")}::${groups
    .slice(bestStart + bestLength)
    .map((group) => group.toString(16))
    .join(":")}`;
}
function ipv6Info(cidr: string) {
  const [rawAddress, prefixRaw] = cidr.split("/");
  const address = parseIPv6(rawAddress!);
  const prefix = prefixRaw === undefined ? 128 : Number(prefixRaw);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 128)
    throw new Error("IPv6 prefix must be 0–128.");
  const mask =
    prefix === 0
      ? 0n
      : ((1n << 128n) - 1n) ^ ((1n << BigInt(128 - prefix)) - 1n);
  const network = address & mask;
  const last = network | ((1n << BigInt(128 - prefix)) - 1n);
  const expanded = Array.from({ length: 8 }, (_, index) =>
    Number((address >> BigInt((7 - index) * 16)) & 0xffffn)
      .toString(16)
      .padStart(4, "0"),
  ).join(":");
  const scope =
    address === 0n
      ? "unspecified"
      : address === 1n
        ? "loopback"
        : address >> 120n === 0xfen
          ? "link-local"
          : ((address >> 120n) & 0xfen) === 0xfen
            ? "unique-local"
            : address >> 120n === 0xfen
              ? "multicast"
              : address >> 125n === 1n
                ? "global unicast"
                : "other";
  return {
    address: ipv6String(address),
    expanded,
    compressed: ipv6String(address),
    prefix,
    network: ipv6String(network),
    last: ipv6String(last),
    addresses: (2n ** BigInt(128 - prefix)).toString(),
    scope,
  };
}

export function cidrConvert(input: DeveloperInput): DeveloperOutput {
  const cidr = requireString(input, "input", "CIDR", 200);
  if (cidr.includes(":")) {
    const info = ipv6Info(cidr);
    return ok(
      `CIDR: ${info.network}/${info.prefix}\nMask: ${"/" + info.prefix}\nRange: ${info.network} – ${info.last}\nAddresses: ${info.addresses}`,
      "text",
      { version: 6, prefix: info.prefix },
    );
  }
  const info = ipv4Info(cidr);
  return ok(
    `CIDR: ${info.network}/${info.prefix}\nNetmask: ${info.mask}\nWildcard: ${info.wildcard}\nRange: ${info.first} – ${info.last}\nUsable: ${info.usable}`,
    "text",
    { version: 4, prefix: info.prefix },
  );
}

export function ipValidate(input: DeveloperInput): DeveloperOutput {
  const value = requireString(input, "input", "IP address", 200).trim();
  try {
    const ip = parseIPv4(value);
    const info = ipv4Info(`${value}/32`);
    return ok(
      `Valid IPv4: ${ipv4String(ip)}\nPrivate/reserved: ${info.private ? "yes" : "no"}`,
      "text",
      { valid: true, version: 4, private: info.private },
    );
  } catch {
    // Try IPv6.
  }
  const ipv6 = parseIPv6(value);
  const info = ipv6Info(`${ipv6String(ipv6)}/128`);
  return ok(`Valid IPv6: ${info.compressed}\nScope: ${info.scope}`, "text", {
    valid: true,
    version: 6,
    scope: info.scope,
  });
}

type DnsAnswer = { name: string; type: number; TTL: number; data: string };
const DNS_TYPES: Record<string, number> = {
  A: 1,
  AAAA: 28,
  CNAME: 5,
  MX: 15,
  TXT: 16,
  NS: 2,
  SOA: 6,
  CAA: 257,
};

export async function dnsLookup(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const hostname = requireString(input, "hostname", "Hostname", 253).replace(
    /\.$/,
    "",
  );
  if (
    !/^(?=.{1,253}$)(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)*[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(
      hostname,
    )
  )
    throw new Error("Enter a valid DNS hostname.");
  const type = optionalString(input, "type", "A").toUpperCase();
  if (!(type in DNS_TYPES))
    throw new Error(
      "Supported DNS types: A, AAAA, CNAME, MX, TXT, NS, SOA, CAA.",
    );
  const fixture = optionalString(input, "records", "");
  let answers: DnsAnswer[];
  let provider = "Cloudflare DNS over HTTPS";
  if (fixture) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(fixture);
    } catch {
      throw new Error("DNS records fixture must be JSON.");
    }
    const answer = (parsed as { Answer?: DnsAnswer[] }).Answer;
    if (!Array.isArray(answer))
      throw new Error("DNS fixture must contain an Answer array.");
    answers = answer;
    provider = "Provided DNS records (not a live lookup)";
  } else {
    const response = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(hostname)}&type=${encodeURIComponent(type)}`,
      {
        headers: { Accept: "application/dns-json" },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!response.ok)
      throw new Error(`DNS provider returned HTTP ${response.status}.`);
    const json = (await response.json()) as { Answer?: DnsAnswer[] };
    answers = json.Answer ?? [];
  }
  if (answers.length === 0)
    return ok(
      "No records returned.",
      "text",
      { records: 0, provider },
      {
        warnings: [
          "No records does not necessarily mean the name does not exist; try another record type.",
        ],
      },
    );
  const output = answers
    .map((answer) => `${answer.name}  ${answer.TTL}s  ${answer.data}`)
    .join("\n");
  return ok(
    output,
    "text",
    { records: answers.length, provider, type },
    {
      table: table(
        ["Name", "TTL", "Data"],
        answers.map((answer) => [answer.name, answer.TTL, answer.data]),
      ),
    },
  );
}

function encodeWsFrame(payload: string): { hex: string; length: number } {
  const data = new TextEncoder().encode(payload);
  if (data.length > 125)
    throw new Error("Demo frame payload must be 125 bytes or less.");
  const mask = crypto.getRandomValues(new Uint8Array(4));
  const frame = new Uint8Array(6 + data.length);
  frame[0] = 0x81;
  frame[1] = 0x80 | data.length;
  frame.set(mask, 2);
  for (let index = 0; index < data.length; index++)
    frame[6 + index] = data[index]! ^ mask[index % 4]!;
  return {
    hex: [...frame].map((byte) => byte.toString(16).padStart(2, "0")).join(""),
    length: frame.length,
  };
}

function decodeServerFrames(input: string): string[] {
  const clean = input.replace(/[^0-9a-f]/gi, "");
  if (clean.length % 2)
    throw new Error("Frame hex must contain complete bytes.");
  const bytes = Uint8Array.from(
    clean.match(/../g)?.map((pair) => Number.parseInt(pair, 16)) ?? [],
  );
  const messages: string[] = [];
  let index = 0;
  while (index + 2 <= bytes.length) {
    const first = bytes[index]!;
    const second = bytes[index + 1]!;
    if (second & 0x80) throw new Error("Server frames must not be masked.");
    let length = second & 0x7f;
    let offset = 2;
    if (length === 126) {
      length = (bytes[offset]! << 8) | bytes[offset + 1]!;
      offset += 2;
    } else if (length === 127) {
      throw new Error(
        "64-bit frame lengths are not supported by this inspector.",
      );
    }
    const opcode = first & 0x0f;
    const payload = bytes.slice(offset + index, offset + index + length);
    if (payload.length !== length)
      throw new Error("Truncated WebSocket frame.");
    if (opcode === 1) messages.push(new TextDecoder().decode(payload));
    else if (opcode === 8) messages.push("[close]");
    else if (opcode === 9) messages.push("[ping]");
    else if (opcode === 10) messages.push("[pong]");
    index += offset + length;
  }
  return messages;
}

export async function websocketTest(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const rawUrl = requireString(input, "url", "WebSocket URL", 2_000);
  const url = validateWebSocketUrl(rawUrl);
  const message = optionalString(input, "message", "hello");
  if (message.length > 10_000) throw new Error("Message is too long.");
  const live = optionalString(input, "live", "no") === "yes";
  const frames = optionalString(input, "frames", "");
  if (!live) {
    const frame = encodeWsFrame(message);
    const decoded = frames ? decodeServerFrames(frames) : [];
    return ok(
      [
        `WebSocket URL: ${url.href}`,
        `Client text frame (masked): ${frame.hex}`,
        decoded.length ? `Decoded server frames: ${decoded.join(" | ")}` : "",
        "Live connection: not requested. Set live to yes in the workspace to connect.",
      ]
        .filter(Boolean)
        .join("\n"),
      "text",
      { live: false, frameBytes: frame.length, decodedFrames: decoded.length },
      {
        table: decoded.length
          ? table(
              ["Decoded frame"],
              decoded.map((item) => [item]),
            )
          : undefined,
        assumptions: [
          "This offline mode builds and reads WebSocket frames without opening a socket.",
        ],
      },
    );
  }
  if (typeof WebSocket === "undefined")
    throw new Error("This runtime does not provide WebSocket.");
  const socket = new WebSocket(url.href);
  const replies: string[] = [];
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error("WebSocket timed out after 8 seconds."));
    }, 8_000);
    socket.addEventListener("open", () => {
      socket.send(message);
    });
    socket.addEventListener("message", (event) => {
      replies.push(String((event as MessageEvent).data).slice(0, 100_000));
      if (replies.length >= 3) {
        clearTimeout(timer);
        socket.close();
        resolve();
      }
    });
    socket.addEventListener("error", () => {
      clearTimeout(timer);
      reject(
        new Error(
          "WebSocket connection failed. Check the URL, network and server.",
        ),
      );
    });
    socket.addEventListener("close", () => {
      clearTimeout(timer);
      resolve();
    });
  });
  return ok(
    replies.length ? replies.join("\n") : "(connected, no reply before close)",
    "text",
    {
      live: true,
      replies: replies.length,
    },
    {
      warnings: [
        "A live WebSocket test sends the supplied message to the remote server. Do not send secrets to an untrusted endpoint.",
      ],
    },
  );
}
