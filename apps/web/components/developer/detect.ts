/** Works out what a pasted snippet is, and what is worth doing with it. */

export type Move = {
  /** Capability id in the developer catalog. */
  id: string;
  label: string;
  input: Record<string, string | number>;
};
export type Found = {
  name: string;
  note?: string;
  color?: string;
  moves: Move[];
};

const HASHES: Record<number, string> = {
  32: "MD5",
  40: "SHA-1",
  64: "SHA-256",
  96: "SHA-384",
  128: "SHA-512",
};

const move = (
  id: string,
  label: string,
  input: Record<string, string | number>,
): Move => ({ id, label, input });

function parsed(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/** Decodes to something a person could read. */
function readableBase64(text: string) {
  try {
    const bytes = Uint8Array.from(
      atob(text.replace(/-/g, "+").replace(/_/g, "/")),
      (char) => char.charCodeAt(0),
    );
    const value = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return value.length > 2 && !/[\0-\x08\x0E-\x1F\uFFFD]/.test(value);
  } catch {
    return false;
  }
}

const basics = (input: string) => [
  move("hash_sha256", "SHA-256", { input }),
  move("base64_codec", "To Base64", { input, mode: "encode" }),
  move("url_codec", "URL-encode", { input, mode: "encode" }),
  move("utf8_inspect", "See the bytes", { input }),
  move("code_lines", "Count lines", { input }),
];

export function detect(raw: string): Found | null {
  const input = raw.trim();
  if (!input) return null;
  const lines = input.split(/\r?\n/);
  const one = lines.length === 1;

  if (/^eyJ[\w-]+\.[\w-]+\.[\w-]*$/.test(input))
    return {
      name: "JSON Web Token",
      moves: [
        move("jwt_decode", "Decode", { input }),
        move("hash_sha256", "SHA-256", { input }),
      ],
    };
  if (/^-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(input))
    return {
      name: "Private key",
      note: "It stays in this tab. Never paste one into a chat, an issue or a site you do not trust.",
      moves: [move("code_lines", "Count lines", { input })],
    };
  if (/^data:[\w/+.;=-]*,/.test(input))
    return {
      name: "Data URI",
      moves: [move("data_uri", "Decode", { input, mode: "decode" })],
    };
  if (/^\$?\s*curl\s/.test(input)) {
    const command = input.replace(/^\$\s*/, "");
    return {
      name: "cURL command",
      moves: [
        move("curl_to_javascript", "To JavaScript", { input: command }),
        move("curl_to_python", "To Python", { input: command }),
      ],
    };
  }
  if (
    /^HTTP\/[\d.]+ \d{3}/.test(input) ||
    (lines.every((line) => /^[\w-]+:\s?.*$/.test(line)) &&
      /^(accept|authorization|cache-control|content-|etag|host|server|set-cookie|user-agent|x-)/i.test(
        input,
      ))
  )
    return {
      name: "HTTP headers",
      moves: [
        move("http_headers", "Inspect", {
          input: input.replace(/^HTTP\/.*\r?\n?/, ""),
        }),
      ],
    };

  if (/^[[{]/.test(input) && !/^\[[\w.-]+\]\s*$/m.test(lines[0]!)) {
    const data = parsed(input);
    if (data !== undefined) {
      const spec =
        typeof data === "object" && data !== null && "openapi" in data;
      const table =
        Array.isArray(data) && data.length > 0 && typeof data[0] === "object";
      return {
        name: spec ? "OpenAPI document" : "JSON",
        moves: [
          ...(spec ? [move("openapi_viewer", "Read the API", { input })] : []),
          move("json_format", "Format", { input, indent: 2 }),
          move("json_to_typescript", "TypeScript", { input, name: "Root" }),
          move("json_to_yaml", "YAML", { input }),
          ...(table ? [move("json_to_csv", "CSV", { input })] : []),
          move("json_schema_generate", "Schema", { input }),
          move("json_minify", "Minify", { input }),
        ],
      };
    }
    if (/^[[{]\s*(["}\]\d[{]|$)/.test(input))
      return {
        name: "Broken JSON",
        moves: [move("json_validate", "Find the mistake", { input })],
      };
  }

  if (/^\s+at .+/m.test(raw) || /^Traceback \(most recent/.test(input))
    return {
      name: "Stack trace",
      moves: [move("stack_trace", "Find my code", { input })],
    };

  if (one) {
    if (/^(https?|wss?|ftp):\/\/\S+$/i.test(input))
      return {
        name: "URL",
        moves: [
          move("url_parse", "Take apart", { input }),
          move("url_codec", "Encode", { input, mode: "encode" }),
          move("url_codec", "Decode", { input, mode: "decode" }),
        ],
      };
    if (
      /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(input) ||
      /^(rgb|hsl)a?\([\d\s.,%/deg-]+\)$/i.test(input)
    )
      return {
        name: "Color",
        color: input,
        moves: [
          move("color_format", "Every format", { input, to: "all" }),
          move("wcag_contrast", "On white", {
            foreground: input,
            background: "#ffffff",
          }),
          move("wcag_contrast", "On black", {
            foreground: input,
            background: "#000000",
          }),
        ],
      };
    if (/^\d{1,3}(\.\d{1,3}){3}\/\d{1,2}$/.test(input))
      return {
        name: "IPv4 network",
        moves: [
          move("ipv4_subnet", "Work it out", { cidr: input }),
          move("cidr_convert", "Convert", { input }),
        ],
      };
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(input))
      return {
        name: "IPv4 address",
        moves: [
          move("ip_validate", "Check", { input }),
          move("ipv4_subnet", "Its /24", { cidr: `${input}/24` }),
        ],
      };
    if (/^[\da-f:]+(\/\d{1,3})?$/i.test(input) && input.split(":").length > 2)
      return {
        name: "IPv6 address",
        moves: [
          input.includes("/")
            ? move("ipv6_calculator", "Work it out", { cidr: input })
            : move("ip_validate", "Check", { input }),
        ],
      };
    if (/^[1-5]\d\d$/.test(input))
      return {
        name: "HTTP status",
        moves: [move("http_status", "Look it up", { code: Number(input) })],
      };
    if (
      /^([\d*/,?A-Z-]+\s+){4}[\d*/,?A-Z-]+$/i.test(input) &&
      /[\d*]/.test(input[0]!) &&
      // Pairs such as "48 65 6c" are bytes, not times.
      !/\b(\d[a-f]|[a-f]\d)\b/i.test(input)
    )
      return {
        name: "Cron schedule",
        moves: [
          move("cron_explain", "Explain", {
            input,
            after: new Date().toISOString(),
          }),
        ],
      };
    if (/^[\da-f]+$/i.test(input) && HASHES[input.length])
      return {
        name: `${HASHES[input.length]} hash`,
        note: `${input.length} hex characters, the length of ${HASHES[input.length] === "MD5" ? "an MD5" : `a ${HASHES[input.length]}`} hash. It cannot be turned back into what it was made from.`,
        moves: [],
      };
    if (/^([\da-f]{2}\s?){4,}$/i.test(input) && /[a-f]|\s/i.test(input))
      return {
        name: "Hexadecimal",
        moves: [move("hex_codec", "Decode", { input, mode: "decode" })],
      };
    if (/^\/.+\/[dgimsuvy]*$/.test(input) && /[\\[\]()*+?^$|{}]/.test(input))
      return {
        name: "Regular expression",
        moves: [
          move("regex_explain", "Explain", {
            pattern: input.replace(/^\/(.+)\/\w*$/, "$1"),
          }),
        ],
      };
    if (
      /^[\w+/-]{8,}={0,2}$/.test(input) &&
      (input.length % 4 === 0 || !input.includes("=")) &&
      readableBase64(input)
    )
      return {
        name: "Base64",
        moves: [move("base64_codec", "Decode", { input, mode: "decode" })],
      };
  }

  if (/^(select|insert|update|delete|create|alter|with)\s/i.test(input))
    return {
      name: "SQL",
      moves: [
        ...(/^create\s+table/i.test(input)
          ? [move("sql_schema_visualizer", "See the tables", { input })]
          : []),
        move("format_sql", "Format", { input }),
      ],
    };
  if (
    /^<!doctype html|^<(html|head|body|div|p|a|span|section|main|ul|table|h\d)[\s>]/i.test(
      input,
    )
  )
    return {
      name: "HTML",
      moves: [
        move("format_html", "Format", { input }),
        move("minify_html", "Minify", { input }),
        move("html_entities", "Escape", { input, mode: "encode" }),
      ],
    };
  if (/^<[?!\w]/.test(input))
    return {
      name: "XML",
      moves: [
        move("format_xml", "Format", { input }),
        move("xml_to_json", "To JSON", { input }),
      ],
    };
  if (
    lines.every((line) => /^\s*(#.*)?$|^(export )?[A-Z_]\w*=/.test(line)) &&
    /^(export )?[A-Z_]\w*=/m.test(input)
  )
    return {
      name: "Environment file",
      moves: [
        move("env_editor", "Hide the secrets", { input, mode: "redact" }),
        move("env_editor", "Sort", { input, mode: "sort" }),
        move("env_editor", "To JSON", { input, mode: "to-json" }),
      ],
    };
  if (/^\s*\[[\w."-]+\]\s*$/m.test(input) && /^[\w."-]+\s*=/m.test(input))
    return { name: "TOML", moves: [move("toml_tool", "Format", { input })] };
  if (/^\s*(import|export|const|let|var|function|async|class)\s/m.test(input))
    return {
      name: "JavaScript",
      moves: [
        move("format_javascript", "Format", { input }),
        move("minify_javascript", "Minify", { input }),
        move("code_lines", "Count lines", { input }),
      ],
    };
  if (/^[^{}]+\{[^{}]*[\w-]+\s*:[^{}]*\}/.test(input))
    return {
      name: "CSS",
      moves: [
        move("format_css", "Format", { input }),
        move("minify_css", "Minify", { input }),
      ],
    };
  if (
    /^(FROM|ARG)\s+\S+/.test(input) &&
    /^(RUN|COPY|CMD|WORKDIR)\s/m.test(input)
  )
    return {
      name: "Dockerfile",
      moves: [move("code_lines", "Count lines", { input })],
    };
  const width = lines[0]!.split(",").length;
  if (
    !one &&
    width > 1 &&
    lines.every((line) => line.split(",").length >= width)
  )
    return {
      name: "CSV",
      moves: [
        move("csv_to_sql", "To SQL", { input, table: "items" }),
        move("csv_validator", "Check", { input }),
        move("csv_editor", "Remove repeats", { input, operation: "dedupe" }),
      ],
    };
  if (
    !one &&
    /^[\w"'-]+:(\s|$)/m.test(input) &&
    lines.every((line) => /^\s*($|#|-|[\w"'./-]+:)/.test(line))
  )
    return {
      name: "YAML",
      moves: [
        move("yaml_to_json", "To JSON", { input }),
        move("format_yaml", "Format", { input }),
      ],
    };
  if (/%[\da-f]{2}/i.test(input))
    return {
      name: "URL-encoded text",
      moves: [move("url_codec", "Decode", { input, mode: "decode" })],
    };
  if (/\\u\{?[\da-f]{4}/i.test(input))
    return {
      name: "Escaped Unicode",
      moves: [move("unicode_escape", "Decode", { input, mode: "decode" })],
    };
  if (/&(#x?[\da-f]+|[a-z]+);/i.test(input))
    return {
      name: "HTML entities",
      moves: [move("html_entities", "Decode", { input, mode: "decode" })],
    };
  return { name: "Plain text", moves: basics(input) };
}

/** The token is a public example. Its signature is the word “signature”. */
export const SAMPLES: [name: string, text: string][] = [
  [
    "Token",
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzQyIiwibmFtZSI6Ik5vb3IiLCJyb2xlIjoiZWRpdG9yIiwiZXhwIjoxNzYwMDAwMDAwfQ.c2lnbmF0dXJl",
  ],
  [
    "JSON",
    '{"order":1042,"paid":true,"customer":{"name":"Noor","city":"Utrecht"},"items":[{"sku":"MUG-01","qty":2},{"sku":"TEE-07","qty":1}]}',
  ],
  ["Broken JSON", '{\n  "name": "zappykit",\n  "live": true,\n}'],
  [
    "cURL",
    'curl -X POST https://api.example.com/orders \\\n  -H \'Content-Type: application/json\' \\\n  -d \'{"sku":"MUG-01","qty":2}\'',
  ],
  ["Cron", "*/15 9-17 * * 1-5"],
  [
    "Stack trace",
    "TypeError: Cannot read properties of undefined (reading 'total')\n    at sumOrder (/app/src/orders/sum.ts:18:22)\n    at Array.map (<anonymous>)\n    at checkout (/app/src/checkout.ts:41:9)\n    at next (/app/node_modules/express/lib/router/route.js:149:13)\n    at process.processTicksAndRejections (node:internal/process/task_queues:105:5)",
  ],
  ["Color", "#ff6937"],
  ["Network", "10.20.4.0/22"],
  [
    "Secrets",
    "PORT=3000\nDATABASE_URL=postgres://app:example@localhost/shop\nAPI_KEY=example-not-a-real-key",
  ],
  ["Base64", "UGFzdGUgdGhlIG1lc3MuIEdldCB0aGUgbWVhbmluZy4="],
];
