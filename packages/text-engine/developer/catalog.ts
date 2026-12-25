/** Canonical Phase 8 developer capability catalog. */
import type {
  DeveloperCapability,
  DeveloperField,
  DeveloperGroup,
  DeveloperInput,
  DeveloperOutput,
} from "./types.ts";
import * as structured from "./structured.ts";
import * as code from "./code.ts";
import * as encoding from "./encoding.ts";
import * as crypto from "./crypto.ts";
import * as web from "./web.ts";
import * as api from "./api.ts";
import * as database from "./database.ts";
import * as debugging from "./debugging.ts";
import * as devops from "./devops.ts";
import { DEMO_KEYS } from "./demo-keys.ts";

export const DEVELOPER_GROUPS: readonly DeveloperGroup[] = [
  {
    id: "A",
    name: "JSON and structured data",
    shortName: "JSON",
    toolId: "developer_json",
    slug: "json",
    description:
      "Format, validate, inspect, query and convert JSON, YAML, XML, TypeScript types and CSV.",
    topic: "structured-data",
  },
  {
    id: "B",
    name: "Code formatting and minification",
    shortName: "Code",
    toolId: "developer_code",
    slug: "code",
    description:
      "Format and minify JavaScript, TypeScript, HTML, CSS, SCSS, SQL, XML, YAML, Markdown, GraphQL and Python, with syntax highlighting.",
    topic: "code",
  },
  {
    id: "C",
    name: "Encoding and decoding",
    shortName: "Encoding",
    toolId: "developer_encoding",
    slug: "encoding",
    description:
      "Convert Base64, URL, HTML entities, Unicode escapes, ASCII, UTF-8 bytes, hex, binary, Base32/58/85, quoted-printable, Punycode, data URIs and JWTs.",
    topic: "encoding",
  },
  {
    id: "D",
    name: "Cryptography and security",
    shortName: "Crypto",
    toolId: "developer_crypto",
    slug: "crypto",
    description:
      "Hash, HMAC, AES-GCM, RSA, ECDSA signatures, secure random tokens and integrity checks.",
    topic: "crypto",
  },
  {
    id: "E",
    name: "Web development and CSS",
    shortName: "Web/CSS",
    toolId: "developer_web",
    slug: "web",
    description:
      "Generate CSS gradients, shadows, layout, transforms, animations, filters and media queries; convert colors and check WCAG contrast.",
    topic: "web",
  },
  {
    id: "F",
    name: "API and networking",
    shortName: "API/Network",
    toolId: "developer_api",
    slug: "api",
    description:
      "Test HTTP requests, inspect headers, build cURL, convert cURL to JavaScript/Python, parse URLs, calculate subnets and inspect DNS.",
    topic: "api",
  },
  {
    id: "G",
    name: "Database and data engineering",
    shortName: "Database",
    toolId: "developer_database",
    slug: "database",
    description:
      "Build SQL, generate inserts, convert CSV/JSON to SQL, visualize schemas, edit/validate CSV and transform tables.",
    topic: "database",
  },
  {
    id: "H",
    name: "Programming and debugging",
    shortName: "Debug",
    toolId: "developer_debugging",
    slug: "debugging",
    description:
      "Test and explain regexes, compare code, count lines, format stack traces, build/explain cron and compare versions.",
    topic: "debugging",
  },
  {
    id: "I",
    name: "DevOps and configuration",
    shortName: "DevOps",
    toolId: "developer_devops",
    slug: "devops",
    description:
      "Generate Docker, Compose, Kubernetes, Git, env, gitignore and GitHub Actions outputs; validate OpenAPI and TOML.",
    topic: "devops",
  },
];

/* Field helpers */
const text = (
  key: string,
  label: string,
  value: string,
  hint?: string,
): DeveloperField => ({
  key,
  label,
  kind: "text",
  default: value,
  ...(hint ? { hint } : {}),
});
const area = (
  key: string,
  label: string,
  value: string,
  rows = 8,
  hint?: string,
): DeveloperField => ({
  key,
  label,
  kind: "textarea",
  default: value,
  rows,
  ...(hint ? { hint } : {}),
});
const codeField = (
  key: string,
  label: string,
  value: string,
  rows = 10,
): DeveloperField => ({ key, label, kind: "code", default: value, rows });
const number = (
  key: string,
  label: string,
  value: number,
  min?: number,
  max?: number,
): DeveloperField => ({
  key,
  label,
  kind: "number",
  default: value,
  ...(min === undefined ? {} : { min }),
  ...(max === undefined ? {} : { max }),
});
const select = (
  key: string,
  label: string,
  options: string[],
  value: string,
): DeveloperField => ({ key, label, kind: "select", options, default: value });
const secret = (key: string, label: string, value = ""): DeveloperField => ({
  key,
  label,
  kind: "text",
  default: value,
  sensitive: true,
});

const exampleFrom = (fields: readonly DeveloperField[]): DeveloperInput =>
  Object.fromEntries(
    fields
      .filter((field) => field.default !== undefined)
      .map((field) => [field.key, field.default!]),
  );

function cap(input: {
  id: string;
  label: string;
  group: DeveloperCapability["group"];
  toolId: string;
  handler: DeveloperCapability["handler"];
  fields: readonly DeveloperField[];
  description?: string;
  keywords?: readonly string[];
  formula?: string;
  assumptions?: readonly string[];
}): DeveloperCapability {
  return {
    id: input.id,
    label: input.label,
    group: input.group,
    toolId: input.toolId,
    description: input.description ?? `${input.label} for developer workflows.`,
    keywords: input.keywords ?? input.label.toLowerCase().split(/\s+/),
    fields: input.fields,
    example: exampleFrom(input.fields),
    formula: input.formula ?? input.label,
    assumptions: input.assumptions ?? [],
    handler: input.handler,
  };
}

const JSON_SAMPLE =
  '{"name":"Utilora","tools":661,"live":true,"tags":["web","api"],"meta":{"phase":8}}';

const A: DeveloperCapability[] = [
  cap({
    id: "json_format",
    label: "JSON Formatter",
    group: "A",
    toolId: "json_formatter",
    handler: structured.jsonFormat,
    fields: [
      codeField("input", "JSON", JSON_SAMPLE),
      number("indent", "Indent", 2, 0, 8),
    ],
    formula: "JSON.parse then JSON.stringify with indentation",
  }),
  cap({
    id: "json_minify",
    label: "JSON Minifier",
    group: "A",
    toolId: "json_formatter",
    handler: structured.jsonMinify,
    fields: [codeField("input", "JSON", JSON_SAMPLE)],
  }),
  cap({
    id: "json_validate",
    label: "JSON Validator",
    group: "A",
    toolId: "json_formatter",
    handler: structured.jsonValidate,
    fields: [codeField("input", "JSON", JSON_SAMPLE)],
  }),
  cap({
    id: "json_tree",
    label: "JSON Tree Viewer",
    group: "A",
    toolId: "developer_json",
    handler: structured.jsonTreeView,
    fields: [codeField("input", "JSON", JSON_SAMPLE)],
  }),
  cap({
    id: "json_editor",
    label: "JSON Editor",
    group: "A",
    toolId: "developer_json",
    handler: structured.jsonEditor,
    fields: [
      codeField("input", "JSON", JSON_SAMPLE),
      number("indent", "Indent", 2, 0, 8),
    ],
  }),
  cap({
    id: "json_diff",
    label: "JSON Diff Checker",
    group: "A",
    toolId: "developer_json",
    handler: structured.jsonDiff,
    fields: [
      codeField("before", "Before", '{"a":1,"b":[1,2]}'),
      codeField("after", "After", '{"a":1,"b":[1,3],"c":true}'),
    ],
  }),
  cap({
    id: "json_schema_validate",
    label: "JSON Schema Validator",
    group: "A",
    toolId: "developer_json",
    handler: structured.jsonSchemaValidate,
    fields: [
      codeField("input", "JSON data", '{"name":"Ada","age":36}'),
      codeField(
        "schema",
        "JSON Schema",
        '{"type":"object","required":["name","age"],"properties":{"name":{"type":"string"},"age":{"type":"integer","minimum":0}}}',
      ),
    ],
  }),
  cap({
    id: "json_schema_generate",
    label: "JSON Schema Generator",
    group: "A",
    toolId: "developer_json",
    handler: structured.jsonSchemaGenerate,
    fields: [codeField("input", "JSON sample", JSON_SAMPLE)],
  }),
  cap({
    id: "jsonpath_test",
    label: "JSONPath Tester",
    group: "A",
    toolId: "developer_json",
    handler: structured.jsonPathQuery,
    fields: [
      codeField(
        "input",
        "JSON",
        '{"store":{"book":[{"title":"A"},{"title":"B"}]}}',
      ),
      text("path", "JSONPath", "$.store.book[*].title"),
    ],
  }),
  cap({
    id: "json_to_yaml",
    label: "JSON to YAML",
    group: "A",
    toolId: "developer_json",
    handler: structured.jsonToYaml,
    fields: [codeField("input", "JSON", JSON_SAMPLE)],
  }),
  cap({
    id: "yaml_to_json",
    label: "YAML to JSON",
    group: "A",
    toolId: "developer_json",
    handler: structured.yamlToJson,
    fields: [
      codeField("input", "YAML", "name: Utilora\ntools: 661\nlive: true"),
    ],
  }),
  cap({
    id: "json_to_xml",
    label: "JSON to XML",
    group: "A",
    toolId: "developer_json",
    handler: structured.jsonToXml,
    fields: [
      codeField("input", "JSON", '{"catalog":{"tool":["json","converters"]}}'),
      text("root", "Root element", "root"),
    ],
  }),
  cap({
    id: "xml_to_json",
    label: "XML to JSON",
    group: "A",
    toolId: "developer_json",
    handler: structured.xmlToJson,
    fields: [
      codeField(
        "input",
        "XML",
        '<catalog><tool id="1">JSON</tool><tool id="2">Converters</tool></catalog>',
      ),
    ],
  }),
  cap({
    id: "json_to_typescript",
    label: "JSON to TypeScript Types",
    group: "A",
    toolId: "developer_json",
    handler: structured.jsonToTypescript,
    fields: [
      codeField(
        "input",
        "JSON",
        '{"user":{"id":1,"active":true},"roles":["admin"]}',
      ),
      text("name", "Root type name", "Root"),
    ],
  }),
  cap({
    id: "json_to_csv",
    label: "JSON to CSV",
    group: "A",
    toolId: "developer_json",
    handler: structured.jsonToCsv,
    fields: [
      codeField(
        "input",
        "JSON",
        '[{"name":"Ada","score":36},{"name":"Lin","score":37}]',
      ),
      select("delimiter", "Delimiter", [",", ";", "\\t", "|"], ","),
    ],
  }),
];

const B: DeveloperCapability[] = [
  cap({
    id: "format_javascript",
    label: "JavaScript Formatter",
    group: "B",
    toolId: "developer_code",
    handler: code.jsFormat,
    fields: [
      codeField(
        "input",
        "JavaScript",
        "const x={a:1,b:[2,3]};function f(){return x.a}",
      ),
    ],
  }),
  cap({
    id: "format_typescript",
    label: "TypeScript Formatter",
    group: "B",
    toolId: "developer_code",
    handler: code.tsFormat,
    fields: [
      codeField(
        "input",
        "TypeScript",
        'interface User{id:number;name:string} const u:User={id:1,name:"Ada"};',
      ),
    ],
  }),
  cap({
    id: "format_html",
    label: "HTML Formatter",
    group: "B",
    toolId: "developer_code",
    handler: code.htmlFormat,
    fields: [
      codeField(
        "input",
        "HTML",
        "<main><h1>Utilora</h1><p>Developer tools</p></main>",
      ),
    ],
  }),
  cap({
    id: "format_css",
    label: "CSS Formatter",
    group: "B",
    toolId: "developer_code",
    handler: code.cssFormat,
    fields: [
      codeField(
        "input",
        "CSS",
        ".card{display:grid;gap:12px;padding:16px;border-radius:12px}",
      ),
    ],
  }),
  cap({
    id: "format_scss",
    label: "SCSS Formatter",
    group: "B",
    toolId: "developer_code",
    handler: code.scssFormat,
    fields: [
      codeField(
        "input",
        "SCSS",
        "$accent:#d3fa72;.card{padding:16px;&:hover{background:$accent}}",
      ),
    ],
  }),
  cap({
    id: "format_sql",
    label: "SQL Formatter",
    group: "B",
    toolId: "developer_code",
    handler: code.sqlFormat,
    fields: [
      codeField(
        "input",
        "SQL",
        "select u.id,u.name,count(o.id) as orders from users u left join orders o on o.user_id=u.id where u.active=true group by u.id,u.name order by orders desc limit 10;",
      ),
    ],
  }),
  cap({
    id: "format_xml",
    label: "XML Formatter",
    group: "B",
    toolId: "developer_code",
    handler: code.xmlFormat,
    fields: [
      codeField(
        "input",
        "XML",
        '<catalog><tool id="1">JSON</tool><tool id="2">Converters</tool></catalog>',
      ),
    ],
  }),
  cap({
    id: "format_yaml",
    label: "YAML Formatter",
    group: "B",
    toolId: "developer_code",
    handler: code.yamlFormat,
    fields: [codeField("input", "YAML", "name: Utilora\nitems:\n- one\n- two")],
  }),
  cap({
    id: "format_markdown",
    label: "Markdown Formatter",
    group: "B",
    toolId: "developer_code",
    handler: code.markdownFormat,
    fields: [
      codeField(
        "input",
        "Markdown",
        "# Title\n\n- one\n- two\n\n```js\nconst a=1\n```",
      ),
    ],
  }),
  cap({
    id: "format_graphql",
    label: "GraphQL Formatter",
    group: "B",
    toolId: "developer_code",
    handler: code.graphqlFormat,
    fields: [
      codeField(
        "input",
        "GraphQL",
        "query User($id:ID!){user(id:$id){id name}}",
      ),
    ],
  }),
  cap({
    id: "format_python",
    label: "Python Formatter",
    group: "B",
    toolId: "developer_code",
    handler: code.pythonFormat,
    fields: [codeField("input", "Python", "def add(a,b):\n\treturn a+b\n\n")],
  }),
  cap({
    id: "minify_javascript",
    label: "JavaScript Minifier",
    group: "B",
    toolId: "developer_code",
    handler: code.jsMinify,
    fields: [
      codeField(
        "input",
        "JavaScript",
        "// comment\nconst value = 1 + 2;\nfunction add(a, b) { return a + b; }",
      ),
    ],
  }),
  cap({
    id: "minify_css",
    label: "CSS Minifier",
    group: "B",
    toolId: "developer_code",
    handler: code.cssMinify,
    fields: [
      codeField(
        "input",
        "CSS",
        "/* comment */\n.card {\n  padding: 16px;\n  color: #181818;\n}",
      ),
    ],
  }),
  cap({
    id: "minify_html",
    label: "HTML Minifier",
    group: "B",
    toolId: "developer_code",
    handler: code.htmlMinify,
    fields: [
      codeField(
        "input",
        "HTML",
        "<main>\n  <h1>Utilora</h1>\n  <!-- comment -->\n  <p>Developer tools</p>\n</main>",
      ),
    ],
  }),
  cap({
    id: "syntax_highlight",
    label: "Code Syntax Highlighter",
    group: "B",
    toolId: "developer_code",
    handler: code.syntaxHighlight,
    fields: [
      codeField(
        "input",
        "Source",
        'const answer = 42;\nconsole.log("hello", answer);',
      ),
      select(
        "language",
        "Language",
        ["auto", "javascript", "json", "css", "html", "sql"],
        "auto",
      ),
    ],
  }),
];

const C: DeveloperCapability[] = [
  cap({
    id: "base64_codec",
    label: "Base64 Encoder and Decoder",
    group: "C",
    toolId: "base64_converter",
    handler: encoding.base64,
    fields: [
      codeField("input", "Input", "Hello, 世界"),
      select("mode", "Mode", ["encode", "decode"], "encode"),
    ],
  }),
  cap({
    id: "url_codec",
    label: "URL Encoder and Decoder",
    group: "C",
    toolId: "url_converter",
    handler: encoding.urlCode,
    fields: [
      codeField("input", "Input", "hello world & more"),
      select("mode", "Mode", ["encode", "decode"], "encode"),
      select("component", "Scope", ["component", "full-url"], "component"),
    ],
  }),
  cap({
    id: "html_entities",
    label: "HTML Entity Encoder and Decoder",
    group: "C",
    toolId: "developer_encoding",
    handler: encoding.htmlEntities,
    fields: [
      codeField("input", "Input", "<p>Hello & welcome</p>"),
      select("mode", "Mode", ["encode", "decode"], "encode"),
    ],
  }),
  cap({
    id: "unicode_escape",
    label: "Unicode Escape Converter",
    group: "C",
    toolId: "developer_encoding",
    handler: encoding.unicodeEscapes,
    fields: [
      codeField("input", "Input", "Hello 世界 🌍"),
      select("mode", "Mode", ["encode", "decode"], "encode"),
    ],
  }),
  cap({
    id: "ascii_convert",
    label: "ASCII Converter",
    group: "C",
    toolId: "developer_encoding",
    handler: encoding.asciiConverter,
    fields: [
      codeField("input", "Input", "Hello"),
      select("mode", "Mode", ["encode", "decode"], "encode"),
    ],
  }),
  cap({
    id: "utf8_inspect",
    label: "UTF-8 Byte Inspector",
    group: "C",
    toolId: "developer_encoding",
    handler: encoding.utf8Inspector,
    fields: [codeField("input", "Text", "Héllo 世界")],
  }),
  cap({
    id: "hex_codec",
    label: "Hex Encoder and Decoder",
    group: "C",
    toolId: "developer_encoding",
    handler: encoding.hexCode,
    fields: [
      codeField("input", "Input", "Hello"),
      select("mode", "Mode", ["encode", "decode"], "encode"),
    ],
  }),
  cap({
    id: "binary_text",
    label: "Binary Text Converter",
    group: "C",
    toolId: "developer_encoding",
    handler: encoding.binaryText,
    fields: [
      codeField("input", "Input", "Hi"),
      select("mode", "Mode", ["encode", "decode"], "encode"),
    ],
  }),
  cap({
    id: "base32_codec",
    label: "Base32 Encoder and Decoder",
    group: "C",
    toolId: "developer_encoding",
    handler: encoding.base32,
    fields: [
      codeField("input", "Input", "Hello"),
      select("mode", "Mode", ["encode", "decode"], "encode"),
    ],
  }),
  cap({
    id: "base58_codec",
    label: "Base58 Encoder and Decoder",
    group: "C",
    toolId: "developer_encoding",
    handler: encoding.base58,
    fields: [
      codeField("input", "Input", "Hello"),
      select("mode", "Mode", ["encode", "decode"], "encode"),
    ],
  }),
  cap({
    id: "base85_codec",
    label: "Base85 Encoder and Decoder",
    group: "C",
    toolId: "developer_encoding",
    handler: encoding.base85,
    fields: [
      codeField("input", "Input", "Hello"),
      select("mode", "Mode", ["encode", "decode"], "encode"),
    ],
  }),
  cap({
    id: "quoted_printable",
    label: "Quoted-Printable Encoder and Decoder",
    group: "C",
    toolId: "developer_encoding",
    handler: encoding.quotedPrintable,
    fields: [
      codeField("input", "Input", "Héllo world"),
      select("mode", "Mode", ["encode", "decode"], "encode"),
    ],
  }),
  cap({
    id: "punycode",
    label: "Punycode Converter",
    group: "C",
    toolId: "developer_encoding",
    handler: encoding.punycode,
    fields: [
      codeField("input", "Input", "münich"),
      select("mode", "Mode", ["encode", "decode"], "encode"),
    ],
  }),
  cap({
    id: "data_uri",
    label: "Data URI Generator and Decoder",
    group: "C",
    toolId: "developer_encoding",
    handler: encoding.dataUri,
    fields: [
      codeField("input", "Input", "Hello"),
      select("mode", "Mode", ["encode", "decode"], "encode"),
      text("mime", "MIME type", "text/plain"),
    ],
  }),
  cap({
    id: "jwt_decode",
    label: "JWT Decoder and Inspector",
    group: "C",
    toolId: "developer_encoding",
    handler: encoding.jwtDecode,
    fields: [
      codeField(
        "input",
        "JWT",
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFkYSIsImV4cCI6NDEwMjQ0NDgwMH0.signature",
      ),
    ],
    assumptions: ["Decoding is not verification."],
  }),
];

const D: DeveloperCapability[] = [
  cap({
    id: "hash_md5",
    label: "MD5 Hash Generator",
    group: "D",
    toolId: "developer_crypto",
    handler: crypto.md5Hash,
    fields: [codeField("input", "Input", "abc")],
  }),
  cap({
    id: "hash_sha1",
    label: "SHA-1 Hash Generator",
    group: "D",
    toolId: "developer_crypto",
    handler: crypto.sha1Hash,
    fields: [codeField("input", "Input", "abc")],
  }),
  cap({
    id: "hash_sha256",
    label: "SHA-256 Hash Generator",
    group: "D",
    toolId: "sha256_checksum",
    handler: crypto.sha256Hash,
    fields: [codeField("input", "Input", "abc")],
  }),
  cap({
    id: "hash_sha384",
    label: "SHA-384 Hash Generator",
    group: "D",
    toolId: "developer_crypto",
    handler: crypto.sha384Hash,
    fields: [codeField("input", "Input", "abc")],
  }),
  cap({
    id: "hash_sha512",
    label: "SHA-512 Hash Generator",
    group: "D",
    toolId: "developer_crypto",
    handler: crypto.sha512Hash,
    fields: [codeField("input", "Input", "abc")],
  }),
  cap({
    id: "hash_sha3",
    label: "SHA-3 Hash Generator",
    group: "D",
    toolId: "developer_crypto",
    handler: crypto.sha3Hash,
    fields: [codeField("input", "Input", "abc")],
  }),
  cap({
    id: "hash_blake2",
    label: "BLAKE2 Hash Generator",
    group: "D",
    toolId: "developer_crypto",
    handler: crypto.blake2Hash,
    fields: [codeField("input", "Input", "abc")],
  }),
  cap({
    id: "hmac_generate",
    label: "HMAC Generator",
    group: "D",
    toolId: "developer_crypto",
    handler: crypto.hmacGenerate,
    fields: [
      codeField("input", "Message", "message"),
      secret("key", "Key", "secret"),
      select("algorithm", "Hash", ["sha256", "sha512", "sha1"], "sha256"),
    ],
  }),
  cap({
    id: "aes_crypt",
    label: "AES Encryption and Decryption",
    group: "D",
    toolId: "developer_crypto",
    handler: crypto.aesCrypt,
    fields: [
      codeField("input", "Input", "Secret message"),
      secret("passphrase", "Passphrase", "correct horse battery staple"),
      select("mode", "Mode", ["encrypt", "decrypt"], "encrypt"),
    ],
    assumptions: ["AES-256-GCM with PBKDF2-SHA-256 (210,000 iterations)."],
  }),
  cap({
    id: "rsa_keypair",
    label: "RSA Key Pair Generator",
    group: "D",
    toolId: "developer_crypto",
    handler: crypto.rsaKeyPair,
    fields: [number("bits", "Modulus bits", 2048, 2048, 4096)],
  }),
  cap({
    id: "rsa_crypt",
    label: "RSA Encryption and Decryption",
    group: "D",
    toolId: "developer_crypto",
    handler: crypto.rsaCrypt,
    fields: [
      codeField("input", "Input", "Utilora"),
      area("key", "PEM key (or “demo”)", "demo", 4),
      select("mode", "Mode", ["encrypt", "decrypt"], "encrypt"),
    ],
  }),
  cap({
    id: "sign_data",
    label: "Digital Signature Generator",
    group: "D",
    toolId: "developer_crypto",
    handler: crypto.signData,
    fields: [
      codeField("input", "Message", "Utilora"),
      area("key", "EC private key (or “demo”)", "demo", 4),
    ],
  }),
  cap({
    id: "verify_signature",
    label: "Digital Signature Verifier",
    group: "D",
    toolId: "developer_crypto",
    handler: crypto.verifySignature,
    fields: [
      codeField("input", "Message", "Utilora"),
      area("key", "EC public key (or “demo”)", "demo", 4),
      area("signature", "Signature (Base64)", DEMO_KEYS.ecSignature, 3),
    ],
  }),
  cap({
    id: "secure_token",
    label: "Secure Random Token Generator",
    group: "D",
    toolId: "developer_crypto",
    handler: crypto.secureToken,
    fields: [
      number("length", "Byte length", 32, 16, 256),
      select("format", "Format", ["base64url", "hex", "base64"], "base64url"),
    ],
  }),
  cap({
    id: "file_integrity",
    label: "File Integrity Verifier",
    group: "D",
    toolId: "sha256_checksum",
    handler: crypto.fileIntegrity,
    fields: [
      text(
        "expected",
        "Expected checksum",
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      ),
      text(
        "actual",
        "Actual checksum",
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      ),
    ],
    assumptions: [
      "The existing file checksum tool reads local file bytes; this comparison verifies the supplied digests.",
    ],
  }),
];

const E: DeveloperCapability[] = [
  cap({
    id: "color_format",
    label: "Color Format Converter",
    group: "E",
    toolId: "developer_web",
    handler: web.colorConvert,
    fields: [
      text("input", "Color", "#d3fa72"),
      select("to", "Target", ["all", "hex", "rgb", "hsl"], "all"),
    ],
  }),
  cap({
    id: "wcag_contrast",
    label: "WCAG Contrast Checker",
    group: "E",
    toolId: "developer_web",
    handler: web.contrastCheck,
    fields: [
      text("foreground", "Foreground", "#181818"),
      text("background", "Background", "#d3fa72"),
    ],
  }),
  cap({
    id: "css_gradient",
    label: "CSS Gradient Generator",
    group: "E",
    toolId: "developer_web",
    handler: web.cssGradient,
    fields: [
      select("type", "Type", ["linear", "radial", "conic"], "linear"),
      number("angle", "Angle", 135, -360, 360),
      text("colors", "Colors (comma-separated)", "#d3fa72,#425bff"),
    ],
  }),
  cap({
    id: "css_box_shadow",
    label: "CSS Box Shadow Generator",
    group: "E",
    toolId: "developer_web",
    handler: web.boxShadow,
    fields: [
      number("x", "X", 0),
      number("y", "Y", 8),
      number("blur", "Blur", 24, 0),
      number("spread", "Spread", 0),
      text("color", "Color", "rgba(0,0,0,.18)"),
      select("inset", "Inset", ["no", "yes"], "no"),
    ],
  }),
  cap({
    id: "css_text_shadow",
    label: "CSS Text Shadow Generator",
    group: "E",
    toolId: "developer_web",
    handler: web.textShadow,
    fields: [
      number("x", "X", 1),
      number("y", "Y", 2),
      number("blur", "Blur", 2, 0),
      text("color", "Color", "rgba(0,0,0,.35)"),
    ],
  }),
  cap({
    id: "css_border_radius",
    label: "CSS Border Radius Generator",
    group: "E",
    toolId: "developer_web",
    handler: web.borderRadius,
    fields: [
      number("radius", "Radius", 16, 0, 500),
      select("unit", "Unit", ["px", "%", "rem"], "px"),
    ],
  }),
  cap({
    id: "css_flexbox",
    label: "CSS Flexbox Playground",
    group: "E",
    toolId: "developer_web",
    handler: web.flexboxPlayground,
    fields: [
      select(
        "direction",
        "Direction",
        ["row", "row-reverse", "column", "column-reverse"],
        "row",
      ),
      select(
        "justify",
        "Justify",
        [
          "flex-start",
          "center",
          "flex-end",
          "space-between",
          "space-around",
          "space-evenly",
        ],
        "center",
      ),
      select(
        "align",
        "Align",
        ["stretch", "flex-start", "center", "flex-end", "baseline"],
        "center",
      ),
      number("gap", "Gap", 12, 0, 200),
      select("wrap", "Wrap", ["nowrap", "wrap", "wrap-reverse"], "wrap"),
    ],
  }),
  cap({
    id: "css_grid",
    label: "CSS Grid Playground",
    group: "E",
    toolId: "developer_web",
    handler: web.gridPlayground,
    fields: [
      number("columns", "Columns", 3, 1, 12),
      number("rows", "Rows", 2, 1, 12),
      number("gap", "Gap", 12, 0, 200),
    ],
  }),
  cap({
    id: "css_transform",
    label: "CSS Transform Generator",
    group: "E",
    toolId: "developer_web",
    handler: web.transformGenerator,
    fields: [
      number("translateX", "Translate X", 0),
      number("translateY", "Translate Y", 0),
      number("rotate", "Rotate", 0),
      number("scale", "Scale", 1),
      number("skew", "Skew", 0),
    ],
  }),
  cap({
    id: "css_animation",
    label: "CSS Animation Generator",
    group: "E",
    toolId: "developer_web",
    handler: web.animationGenerator,
    fields: [
      text("name", "Name", "utilora-fade"),
      number("duration", "Duration (s)", 1.2, 0.1, 60),
      select(
        "timing",
        "Timing",
        ["ease", "linear", "ease-in", "ease-out", "ease-in-out"],
        "ease",
      ),
      text("from", "From CSS", "opacity: 0; transform: translateY(12px);"),
      text("to", "To CSS", "opacity: 1; transform: translateY(0);"),
    ],
  }),
  cap({
    id: "css_transition",
    label: "CSS Transition Generator",
    group: "E",
    toolId: "developer_web",
    handler: web.transitionGenerator,
    fields: [
      text("property", "Property", "all"),
      number("duration", "Duration (s)", 0.25, 0, 60),
      select(
        "timing",
        "Timing",
        ["ease", "linear", "ease-in", "ease-out", "ease-in-out"],
        "ease",
      ),
      number("delay", "Delay (s)", 0, 0, 60),
    ],
  }),
  cap({
    id: "css_clip_path",
    label: "CSS Clip Path Generator",
    group: "E",
    toolId: "developer_web",
    handler: web.clipPath,
    fields: [
      select(
        "shape",
        "Shape",
        ["polygon", "circle", "ellipse", "inset"],
        "polygon",
      ),
      text("value", "Value", "50% 0, 100% 50%, 50% 100%, 0 50%"),
    ],
  }),
  cap({
    id: "css_filter",
    label: "CSS Filter Generator",
    group: "E",
    toolId: "developer_web",
    handler: web.filterGenerator,
    fields: [
      number("blur", "Blur", 0, 0, 100),
      number("brightness", "Brightness %", 100, 0, 500),
      number("contrast", "Contrast %", 100, 0, 500),
      number("saturate", "Saturate %", 100, 0, 500),
      number("grayscale", "Grayscale %", 0, 0, 100),
      number("hue", "Hue rotate", 0, -360, 360),
    ],
  }),
  cap({
    id: "css_media_query",
    label: "CSS Media Query Builder",
    group: "E",
    toolId: "developer_web",
    handler: web.mediaQueryBuilder,
    fields: [
      number("minWidth", "Min width", 768, 0, 100000),
      number("maxWidth", "Max width", 0, 0, 100000),
      select(
        "orientation",
        "Orientation",
        ["any", "portrait", "landscape"],
        "any",
      ),
      select("scheme", "Color scheme", ["any", "light", "dark"], "any"),
      select(
        "reducedMotion",
        "Reduced motion",
        ["any", "reduce", "no-preference"],
        "any",
      ),
    ],
  }),
  cap({
    id: "responsive_viewport",
    label: "Responsive Viewport Previewer",
    group: "E",
    toolId: "developer_web",
    handler: web.viewportPreview,
    fields: [
      number("width", "Width", 390, 120, 10000),
      number("height", "Height", 844, 120, 10000),
      number("scale", "Preview scale", 0.5, 0.1, 1),
    ],
  }),
];

const F: DeveloperCapability[] = [
  cap({
    id: "http_request",
    label: "HTTP API Request Tester",
    group: "F",
    toolId: "developer_api",
    handler: api.httpRequest,
    fields: [
      text("url", "URL", "data:text/plain,hello%20Utilora"),
      select(
        "method",
        "Method",
        ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        "GET",
      ),
      area("headers", "Headers", "Accept: text/plain", 3),
      area("body", "Body", "", 3),
      number("timeout", "Timeout (ms)", 10000, 500, 30000),
    ],
  }),
  cap({
    id: "http_headers",
    label: "HTTP Header Inspector",
    group: "F",
    toolId: "developer_api",
    handler: api.httpHeaders,
    fields: [
      area(
        "input",
        "Headers",
        "content-type: application/json\ncache-control: no-store\nx-content-type-options: nosniff",
        5,
      ),
    ],
  }),
  cap({
    id: "curl_builder",
    label: "cURL Command Builder",
    group: "F",
    toolId: "developer_api",
    handler: api.curlBuilder,
    fields: [
      text("url", "URL", "https://api.example.com/v1/tools"),
      select(
        "method",
        "Method",
        ["GET", "POST", "PUT", "PATCH", "DELETE"],
        "POST",
      ),
      area(
        "headers",
        "Headers",
        "Content-Type: application/json\nAuthorization: Bearer $TOKEN",
        3,
      ),
      area("body", "Body", '{"query":"json"}', 3),
    ],
  }),
  cap({
    id: "curl_to_javascript",
    label: "cURL to JavaScript Converter",
    group: "F",
    toolId: "developer_api",
    handler: api.curlToJavascript,
    fields: [
      area(
        "input",
        "cURL command",
        "curl -X POST 'https://api.example.com/items' -H 'Content-Type: application/json' -d '{\"name\":\"Ada\"}'",
        4,
      ),
    ],
  }),
  cap({
    id: "curl_to_python",
    label: "cURL to Python Converter",
    group: "F",
    toolId: "developer_api",
    handler: api.curlToPython,
    fields: [
      area(
        "input",
        "cURL command",
        "curl 'https://api.example.com/items' -H 'Accept: application/json'",
        4,
      ),
    ],
  }),
  cap({
    id: "http_status",
    label: "HTTP Status Code Reference",
    group: "F",
    toolId: "developer_api",
    handler: api.httpStatus,
    fields: [number("code", "Status code", 404, 100, 599)],
  }),
  cap({
    id: "mime_lookup",
    label: "MIME Type Lookup",
    group: "F",
    toolId: "developer_api",
    handler: api.mimeLookup,
    fields: [text("input", "Extension or MIME", "json")],
  }),
  cap({
    id: "url_parse",
    label: "URL Parser",
    group: "F",
    toolId: "developer_api",
    handler: api.urlParse,
    fields: [
      text(
        "input",
        "URL",
        "https://user@example.com:8443/path/to/page?q=utilora&lang=en#section",
      ),
    ],
  }),
  cap({
    id: "query_builder",
    label: "Query Parameter Builder",
    group: "F",
    toolId: "developer_api",
    handler: api.queryBuilder,
    fields: [
      area("input", "Parameters", "q=unit converter\nlang=en\npage=2", 4),
      text("baseUrl", "Base URL", "https://utilora.com/search"),
    ],
  }),
  cap({
    id: "ipv4_subnet",
    label: "IPv4 Subnet Calculator",
    group: "F",
    toolId: "developer_api",
    handler: api.ipv4Subnet,
    fields: [text("cidr", "IPv4 CIDR", "192.168.1.10/24")],
  }),
  cap({
    id: "ipv6_calculator",
    label: "IPv6 Address Calculator",
    group: "F",
    toolId: "developer_api",
    handler: api.ipv6Calculator,
    fields: [text("cidr", "IPv6 CIDR", "2001:db8::1/64")],
  }),
  cap({
    id: "cidr_convert",
    label: "CIDR Converter",
    group: "F",
    toolId: "developer_api",
    handler: api.cidrConvert,
    fields: [text("input", "CIDR", "10.0.0.0/8")],
  }),
  cap({
    id: "ip_validate",
    label: "IP Address Format Validator",
    group: "F",
    toolId: "developer_api",
    handler: api.ipValidate,
    fields: [text("input", "IP address", "2001:db8::1")],
  }),
  cap({
    id: "dns_lookup",
    label: "DNS Record Lookup",
    group: "F",
    toolId: "developer_api",
    handler: api.dnsLookup,
    fields: [
      text("hostname", "Hostname", "example.com"),
      select(
        "type",
        "Record type",
        ["A", "AAAA", "CNAME", "MX", "TXT", "NS", "SOA", "CAA"],
        "A",
      ),
      area(
        "records",
        "Records fixture (optional; leave blank for live DoH)",
        '{"Answer":[{"name":"example.com.","type":1,"TTL":300,"data":"93.184.216.34"}]}',
        4,
      ),
    ],
  }),
  cap({
    id: "websocket_test",
    label: "WebSocket Testing Client",
    group: "F",
    toolId: "developer_api",
    handler: api.websocketTest,
    fields: [
      text("url", "WebSocket URL", "wss://echo.websocket.events"),
      text("message", "Message", "hello"),
      select("live", "Live connection", ["no", "yes"], "no"),
      text("frames", "Server frame hex (offline mode)", "81026869"),
    ],
  }),
];

const G: DeveloperCapability[] = [
  cap({
    id: "sql_query_builder",
    label: "SQL Query Builder",
    group: "G",
    toolId: "developer_database",
    handler: database.sqlQueryBuilder,
    fields: [
      text("table", "Table", "users"),
      text("columns", "Columns", "id, name, email"),
      area(
        "conditions",
        "Conditions (one per line)",
        "active = TRUE\ncreated_at >= '2026-01-01'",
        3,
      ),
      text("orderBy", "Order by", "name ASC"),
      number("limit", "Limit", 50, 0, 100000),
    ],
  }),
  cap({
    id: "sql_insert_generator",
    label: "SQL INSERT Statement Generator",
    group: "G",
    toolId: "developer_database",
    handler: database.sqlInsert,
    fields: [
      text("table", "Table", "users"),
      text("columns", "Columns", "name, email"),
      area(
        "rows",
        "Rows (CSV per line)",
        "Ada, ada@example.com\nLin, lin@example.com",
        4,
      ),
    ],
  }),
  cap({
    id: "csv_to_sql",
    label: "CSV to SQL Converter",
    group: "G",
    toolId: "developer_database",
    handler: database.csvToSql,
    fields: [
      text("table", "Table", "people"),
      codeField("input", "CSV", "name,age,city\nAda,36,London\nLin,37,Paris"),
    ],
  }),
  cap({
    id: "json_to_sql",
    label: "JSON to SQL Converter",
    group: "G",
    toolId: "developer_database",
    handler: database.jsonToSql,
    fields: [
      text("table", "Table", "people"),
      codeField(
        "input",
        "JSON",
        '[{"name":"Ada","age":36},{"name":"Lin","age":37}]',
      ),
    ],
  }),
  cap({
    id: "sql_schema_visualizer",
    label: "SQL Schema Visualizer",
    group: "G",
    toolId: "developer_database",
    handler: database.schemaVisualize,
    fields: [
      codeField(
        "input",
        "SQL schema",
        "CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT);\nCREATE TABLE orders (id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id), total REAL);",
      ),
    ],
  }),
  cap({
    id: "csv_editor",
    label: "CSV Editor",
    group: "G",
    toolId: "developer_database",
    handler: database.csvEditor,
    fields: [
      codeField("input", "CSV", "name,city\n Ada , London \nLin,Paris\n, "),
      select(
        "operation",
        "Operation",
        ["clean", "dedupe", "sort", "dropEmpty", "dropColumn"],
        "clean",
      ),
      text("column", "Column (for sort/drop)", "name"),
    ],
  }),
  cap({
    id: "csv_validator",
    label: "CSV Validator",
    group: "G",
    toolId: "developer_database",
    handler: database.csvValidate,
    fields: [codeField("input", "CSV", "name,age\nAda,36\nLin\nBob,40,extra")],
  }),
  cap({
    id: "tsv_to_csv",
    label: "TSV to CSV Converter",
    group: "G",
    toolId: "developer_database",
    handler: database.tsvToCsv,
    fields: [codeField("input", "TSV", "name\tage\nAda\t36\nLin\t37")],
  }),
  cap({
    id: "xml_schema_validator",
    label: "XML Schema Validator",
    group: "G",
    toolId: "developer_database",
    handler: database.xmlSchemaValidate,
    fields: [
      codeField("input", "XML", '<catalog><tool id="1">JSON</tool></catalog>'),
      codeField(
        "schema",
        "XSD (optional)",
        '<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"><xs:element name="catalog"><xs:complexType><xs:sequence><xs:element name="tool" maxOccurs="unbounded"/></xs:sequence></xs:complexType></xs:element></xs:schema>',
      ),
    ],
  }),
  cap({
    id: "data_table_transform",
    label: "Data Table Transformer",
    group: "G",
    toolId: "developer_database",
    handler: database.dataTableTransform,
    fields: [
      codeField("input", "CSV", "name,score\nAda,36\nLin,37"),
      select(
        "operation",
        "Operation",
        ["transpose", "dedupe", "select", "sort"],
        "transpose",
      ),
      text("columns", "Columns (select/sort)", "name"),
    ],
  }),
];

const H: DeveloperCapability[] = [
  cap({
    id: "regex_test",
    label: "Regular Expression Tester",
    group: "H",
    toolId: "developer_debugging",
    handler: debugging.regexTest,
    fields: [
      text("pattern", "Pattern", "\\b(\\w+)@(\\w+)\\.com\\b"),
      text("flags", "Flags", "g"),
      codeField(
        "input",
        "Test text",
        "Ada: ada@example.com\nLin: lin@utilora.com",
      ),
      text("replacement", "Replacement (optional)", "[$1 at $2]"),
    ],
  }),
  cap({
    id: "regex_build",
    label: "Regular Expression Builder",
    group: "H",
    toolId: "developer_debugging",
    handler: debugging.regexBuild,
    fields: [
      text("literal", "Literal text", "invoice"),
      text("prefix", "Prefix", "\\b"),
      text("suffix", "Suffix", "\\d{4}\\b"),
      select(
        "quantifier",
        "Quantifier",
        [
          "one",
          "optional",
          "zero-or-more",
          "one-or-more",
          "exactly-3",
          "2-to-5",
        ],
        "one",
      ),
      select("case", "Case", ["sensitive", "insensitive"], "sensitive"),
    ],
  }),
  cap({
    id: "regex_explain",
    label: "Regular Expression Explainer",
    group: "H",
    toolId: "developer_debugging",
    handler: debugging.regexExplain,
    fields: [text("pattern", "Pattern", "^(\\d{3})-[A-Z]+$")],
  }),
  cap({
    id: "code_diff",
    label: "Code Diff Viewer",
    group: "H",
    toolId: "developer_debugging",
    handler: debugging.codeDiff,
    fields: [
      codeField("before", "Before", "function add(a, b) {\n  return a - b;\n}"),
      codeField("after", "After", "function add(a, b) {\n  return a + b;\n}"),
    ],
  }),
  cap({
    id: "code_lines",
    label: "Code Line Counter",
    group: "H",
    toolId: "developer_debugging",
    handler: debugging.codeLineCounter,
    fields: [
      codeField(
        "input",
        "Source code",
        "// comment\nexport function add(a: number, b: number) {\n  return a + b;\n}\n",
      ),
    ],
  }),
  cap({
    id: "stack_trace",
    label: "Stack Trace Formatter",
    group: "H",
    toolId: "developer_debugging",
    handler: debugging.stackTrace,
    fields: [
      codeField(
        "input",
        "Stack trace",
        "TypeError: Cannot read properties of undefined\n    at render (/app/src/view.tsx:42:13)\n    at Array.map (<anonymous>)\n    at processTicksAndRejections (node:internal/process/task_queues:95:5)",
      ),
    ],
  }),
  cap({
    id: "cron_build",
    label: "Cron Expression Builder",
    group: "H",
    toolId: "developer_debugging",
    handler: debugging.cronBuild,
    fields: [
      text("minute", "Minute", "0"),
      text("hour", "Hour", "9"),
      text("day", "Day of month", "*"),
      text("month", "Month", "*"),
      text("weekday", "Day of week", "1-5"),
    ],
  }),
  cap({
    id: "cron_explain",
    label: "Cron Expression Explainer",
    group: "H",
    toolId: "developer_debugging",
    handler: debugging.cronExplain,
    fields: [
      text("input", "Cron expression", "*/15 9-17 * * 1-5"),
      text("after", "After (ISO)", "2026-01-01T00:00:00Z"),
    ],
  }),
  cap({
    id: "semver_compare",
    label: "Semantic Version Comparator",
    group: "H",
    toolId: "developer_debugging",
    handler: debugging.semverCompare,
    fields: [
      text("a", "Version A", "1.2.3-beta.1"),
      text("b", "Version B", "1.2.3"),
    ],
  }),
  cap({
    id: "dependency_constraint",
    label: "Dependency Version Constraint Tester",
    group: "H",
    toolId: "developer_debugging",
    handler: debugging.dependencyConstraint,
    fields: [
      text("version", "Version", "2.4.1"),
      text("constraint", "Constraint", "^2.3.0 || >=3.0.0 <4.0.0"),
    ],
  }),
];

const I: DeveloperCapability[] = [
  cap({
    id: "dockerfile_builder",
    label: "Dockerfile Builder",
    group: "I",
    toolId: "developer_devops",
    handler: devops.dockerfileBuilder,
    fields: [
      text("base", "Base image", "node:22-alpine"),
      text("workdir", "Workdir", "/app"),
      text("install", "Install command", "pnpm install --frozen-lockfile"),
      text("build", "Build command", "pnpm build"),
      text("start", "Start command", "pnpm start"),
      number("port", "Port", 3000, 1, 65535),
      select("multiStage", "Multi-stage", ["yes", "no"], "yes"),
    ],
  }),
  cap({
    id: "docker_compose",
    label: "Docker Compose Configuration Builder",
    group: "I",
    toolId: "developer_devops",
    handler: devops.composeBuilder,
    fields: [
      text("project", "Project name", "utilora-app"),
      area(
        "services",
        "Services (name=image:port)",
        "web=nginx:alpine:8080\ndb=postgres:16:5432",
        4,
      ),
    ],
  }),
  cap({
    id: "kubernetes_manifest",
    label: "Kubernetes Manifest Builder",
    group: "I",
    toolId: "developer_devops",
    handler: devops.kubernetesBuilder,
    fields: [
      text("app", "App name", "utilora-web"),
      text("image", "Image", "nginx:1.27-alpine"),
      number("replicas", "Replicas", 2, 1, 100),
      number("port", "Container port", 8080, 1, 65535),
      text("namespace", "Namespace", "default"),
    ],
  }),
  cap({
    id: "git_builder",
    label: "Git Command Reference and Builder",
    group: "I",
    toolId: "developer_devops",
    handler: devops.gitBuilder,
    fields: [
      select(
        "command",
        "Command",
        [
          "status",
          "switch-branch",
          "create-branch",
          "commit",
          "log",
          "diff",
          "stash",
          "cherry-pick",
          "rebase",
          "reset-soft",
          "find-large-files",
        ],
        "status",
      ),
      text("branch", "Branch", "feature/work"),
      text("message", "Message", "Describe the change"),
      number("count", "Count", 5, 1, 100),
      text("commit", "Commit", "HEAD~1"),
      text("path", "Path", "."),
    ],
  }),
  cap({
    id: "env_editor",
    label: "Environment Variable File Editor",
    group: "I",
    toolId: "developer_devops",
    handler: devops.envEditor,
    fields: [
      area(
        "input",
        "Env file",
        "API_URL=https://api.example.com\nAPI_TOKEN=secret-value\nAPI_URL=https://api2.example.com",
        5,
      ),
      select(
        "mode",
        "Mode",
        ["format", "sort", "dedupe", "redact", "to-json", "from-json"],
        "redact",
      ),
    ],
  }),
  cap({
    id: "gitignore_generator",
    label: ".gitignore Generator",
    group: "I",
    toolId: "developer_devops",
    handler: devops.gitignoreGenerator,
    fields: [
      text("stacks", "Templates", "node,macos,env,ide"),
      area("extra", "Extra patterns", "*.local\n!.env.example", 3),
    ],
  }),
  cap({
    id: "github_actions_builder",
    label: "GitHub Actions Workflow Builder",
    group: "I",
    toolId: "developer_devops",
    handler: devops.githubActions,
    fields: [
      text("name", "Workflow name", "CI"),
      text("branch", "Branch", "main"),
      number("nodeVersion", "Node version", 22, 18, 30),
      select(
        "packageManager",
        "Package manager",
        ["pnpm", "npm", "yarn"],
        "pnpm",
      ),
    ],
  }),
  cap({
    id: "openapi_validate",
    label: "OpenAPI Specification Validator",
    group: "I",
    toolId: "developer_devops",
    handler: devops.openapiValidate,
    fields: [
      codeField(
        "input",
        "OpenAPI document",
        'openapi: 3.1.0\ninfo:\n  title: Example API\n  version: 1.0.0\npaths:\n  /items:\n    get:\n      summary: List items\n      responses:\n        "200":\n          description: OK',
      ),
    ],
  }),
  cap({
    id: "openapi_viewer",
    label: "OpenAPI Specification Viewer",
    group: "I",
    toolId: "developer_devops",
    handler: devops.openapiViewer,
    fields: [
      codeField(
        "input",
        "OpenAPI document",
        'openapi: 3.1.0\ninfo:\n  title: Example API\n  version: 1.0.0\nservers:\n  - url: https://api.example.com\npaths:\n  /items:\n    get:\n      summary: List items\n      responses:\n        "200":\n          description: OK',
      ),
    ],
  }),
  cap({
    id: "toml_tool",
    label: "TOML Formatter and Validator",
    group: "I",
    toolId: "developer_devops",
    handler: devops.tomlTool,
    fields: [
      codeField(
        "input",
        "TOML",
        'title="Utilora"\n[owner]\nname="Ada"\nactive=true\ntags=["web","api"]',
      ),
    ],
  }),
];

export const DEVELOPER_CAPABILITIES: readonly DeveloperCapability[] = [
  ...A,
  ...B,
  ...C,
  ...D,
  ...E,
  ...F,
  ...G,
  ...H,
  ...I,
] as const;

if (DEVELOPER_CAPABILITIES.length !== 120)
  throw new Error(
    `Phase 8 catalog must contain 120 capabilities, found ${DEVELOPER_CAPABILITIES.length}.`,
  );
const ids = new Set(DEVELOPER_CAPABILITIES.map((item) => item.id));
if (ids.size !== DEVELOPER_CAPABILITIES.length)
  throw new Error("Developer capability ids must be unique.");

export function getDeveloperCapability(id: string): DeveloperCapability {
  const found = DEVELOPER_CAPABILITIES.find((item) => item.id === id);
  if (!found) throw new Error(`Unknown developer capability “${id}”.`);
  return found;
}

export function developerCapabilitiesForTool(
  toolId: string,
): DeveloperCapability[] {
  return DEVELOPER_CAPABILITIES.filter((item) => item.toolId === toolId);
}

export async function runDeveloperCapability(
  id: string,
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  return getDeveloperCapability(id).handler(input);
}

export function getDeveloperGroup(
  id: DeveloperCapability["group"],
): DeveloperGroup {
  const found = DEVELOPER_GROUPS.find((group) => group.id === id);
  if (!found) throw new Error(`Unknown developer group “${id}”.`);
  return found;
}

/** New group tools created in Phase 8 (the six existing developer tools stay separate). */
export const DEVELOPER_GROUP_TOOL_IDS: readonly string[] = DEVELOPER_GROUPS.map(
  (group) => group.toolId,
);
