export type ContentCode = {
  title: string;
  language: string;
  code: string;
};

export type ContentTable = {
  head: string[];
  rows: string[][];
};

export type ContentSection = {
  id: string;
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  steps?: string[];
  code?: ContentCode[];
  table?: ContentTable;
  callout?: {
    title: string;
    text: string;
    tone?: "neutral" | "accent" | "warning";
  };
  links?: { label: string; href: string }[];
};

export type DeveloperDocPage = {
  title: string;
  lead: string;
  sections: ContentSection[];
};

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8787";

export const developerPages: Record<string, DeveloperDocPage> = {
  docs: {
    title: "Documentation",
    lead: "Everything a developer or AI agent needs to discover, inspect and execute ZappyKit tools through REST, MCP, SDKs and the CLI.",
    sections: [
      {
        id: "start-here",
        title: "Start here",
        paragraphs: [
          "ZappyKit exposes one canonical tool registry through several interfaces. Schemas, examples and limits in this portal are generated from that registry so the docs stay aligned with the implementation.",
        ],
        links: [
          {
            label: "Quickstart — first authenticated call",
            href: "/developers/quickstart",
          },
          {
            label: "Tool catalog — canonical contracts",
            href: "/developers/tools",
          },
          {
            label: "API reference — generated endpoints",
            href: "/developers/api-reference",
          },
          {
            label: "MCP overview — local and remote servers",
            href: "/developers/mcp",
          },
          {
            label: "Agent Hub — integration guidance for AI agents",
            href: "/agents",
          },
        ],
      },
      {
        id: "what-is-verified",
        title: "What is verified",
        paragraphs: [
          "The current workspace has automated tests for the registry, runtime, REST Worker behavior against local D1, local and remote MCP initialization/list/execute, TypeScript and Python SDKs, CLI, the reference workflow and the browser playground contract.",
        ],
        callout: {
          title: "Be precise about compatibility",
          text: "Local Worker verification does not equal a production deployment or verified compatibility with every third-party MCP client. The Integrations page separates tested surfaces from unverified ones.",
        },
        links: [
          { label: "Integration status", href: "/developers/integrations" },
        ],
      },
      {
        id: "document-conventions",
        title: "Conventions used in these docs",
        bullets: [
          "All API paths are relative to your configured API origin and start with /api/v1, except /health and the remote MCP endpoint /mcp.",
          "All tool input and output payloads are JSON and are validated against the canonical schema.",
          "Remote execution requires an Authorization: Bearer <key> header. Local browser tools and local stdio MCP execution do not.",
          "Code examples use environment variables for origins and credentials so secrets never need to be embedded.",
        ],
      },
    ],
  },
  quickstart: {
    title: "Quickstart",
    lead: "Make your first authenticated ZappyKit tool execution in four steps using a scoped API key.",
    sections: [
      {
        id: "prerequisites",
        title: "Prerequisites",
        bullets: [
          "A running ZappyKit API Worker. Local development defaults to http://localhost:8787.",
          "A scoped API key created by an operator (development keys are provisioned through the admin API).",
          "The key must include the tools:execute scope to run tools.",
        ],
        callout: {
          title: "Keys are shown once",
          text: "Raw keys are returned only when created or rotated. Store them in a secret manager and never commit them or place them in browser URLs.",
        },
      },
      {
        id: "discover-tools",
        title: "1. Discover a tool",
        paragraphs: ["The discovery endpoints are public and need no key."],
        code: [
          {
            title: "List callable tools",
            language: "bash",
            code: `curl "$UTILORA_API_URL/api/v1/tools"`,
          },
          {
            title: "Fetch one contract",
            language: "bash",
            code: `curl "$UTILORA_API_URL/api/v1/tools/percentage_calculator"`,
          },
        ],
      },
      {
        id: "inspect-input",
        title: "2. Read the input schema",
        paragraphs: [
          "Each tool has an input schema and an example. For the percentage calculator, mode is one of of, change or difference, and both a and b are finite numbers.",
        ],
        code: [
          {
            title: "Example input",
            language: "json",
            code: `{
  "mode": "of",
  "a": 20,
  "b": 150
}`,
          },
        ],
      },
      {
        id: "execute",
        title: "3. Execute with your key",
        paragraphs: [
          "Send JSON to POST /api/v1/tools/:id/execute. Successful executions return the shared runtime result shape with state, output, durationMs and id.",
        ],
        code: [
          {
            title: "Authenticated request",
            language: "bash",
            code: `curl -X POST "$UTILORA_API_URL/api/v1/tools/percentage_calculator/execute" \\
  -H "Authorization: Bearer $UTILORA_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"mode":"of","a":20,"b":150}'`,
          },
          {
            title: "Response",
            language: "json",
            code: `{
  "id": "5a1c2c8f-2a7d-4d5f-98dc-9ffbd2c94a10",
  "state": "completed",
  "output": { "value": 30 },
  "durationMs": 1
}`,
          },
        ],
      },
      {
        id: "next-steps",
        title: "4. Inspect usage and execution metadata",
        bullets: [
          "GET /api/v1/usage requires the usage:read scope and returns daily execution counts for the key's account.",
          "GET /api/v1/executions/:id requires executions:read and only returns executions belonging to the key's account.",
          "Use an optional Idempotency-Key header on execution requests to prevent accidental duplicate charges during retries.",
        ],
        links: [
          {
            label: "Authentication & scopes",
            href: "/developers/authentication",
          },
          { label: "Error codes", href: "/developers/errors" },
          { label: "Open the API playground", href: "/developers/playground" },
        ],
      },
    ],
  },
  api: {
    title: "REST API",
    lead: "A versioned JSON API for discovery, authenticated execution and usage metadata.",
    sections: [
      {
        id: "base-url",
        title: "Base URL and versioning",
        paragraphs: [
          `Local development uses ${API}. Deployments configure their own API origin through UTILORA_API_URL (server-side clients) or NEXT_PUBLIC_API_URL (browser playground). All routes below are relative to that origin.`,
          "The current API version is v1 and lives under /api/v1. Tool IDs are stable; schema changes should be treated as contract changes and checked against the tool version.",
        ],
      },
      {
        id: "public-routes",
        title: "Public discovery routes",
        table: {
          head: ["Method", "Path", "Purpose"],
          rows: [
            ["GET", "/health", "Liveness check returning { status: 'ok' }"],
            ["GET", "/api/v1/status", "Version and availability status"],
            ["GET", "/api/v1/categories", "Published categories"],
            [
              "GET",
              "/api/v1/tools",
              "Published tools with metadata and JSON Schemas",
            ],
            [
              "GET",
              "/api/v1/tools/:id",
              "One tool contract by canonical tool ID",
            ],
            [
              "POST",
              "/api/v1/tools/search",
              "Search published tools: { query }",
            ],
            [
              "GET",
              "/api/v1/openapi.json",
              "OpenAPI 3.1 document generated from the registry",
            ],
            [
              "GET",
              "/api/v1/config",
              "Public client configuration (adsEnabled)",
            ],
            ["GET", "/api/v1/feature-flags", "Current feature flag rows"],
            ["POST", "/api/v1/feedback", "Send feedback: { message }"],
          ],
        },
      },
      {
        id: "authenticated-routes",
        title: "Authenticated routes",
        table: {
          head: ["Method", "Path", "Scope", "Purpose"],
          rows: [
            [
              "POST",
              "/api/v1/tools/:id/execute",
              "tools:execute",
              "Validate and execute a tool",
            ],
            [
              "GET",
              "/api/v1/auth/status",
              "tools:execute",
              "Verify the key and scope",
            ],
            [
              "GET",
              "/api/v1/usage",
              "usage:read",
              "Daily execution totals for the account",
            ],
            [
              "GET",
              "/api/v1/executions/:id",
              "executions:read",
              "Execution metadata for the account",
            ],
          ],
        },
      },
      {
        id: "execution-shape",
        title: "Execution request and result",
        paragraphs: [
          "The request body is the tool input JSON. The response uses the shared runtime result. A failed tool execution returns HTTP 422 with the same result shape and an error code and message.",
        ],
        code: [
          {
            title: "Success response shape",
            language: "json",
            code: `{
  "id": "uuid",
  "state": "completed",
  "output": { "...": "validated tool output" },
  "durationMs": 2
}`,
          },
          {
            title: "Failed tool execution (HTTP 422)",
            language: "json",
            code: `{
  "id": "uuid",
  "state": "failed",
  "error": {
    "code": "EXECUTION_FAILED",
    "message": "The tool could not process the input. Check the values and format."
  },
  "durationMs": 2
}`,
          },
        ],
      },
      {
        id: "idempotency-limits",
        title: "Idempotency and request limits",
        bullets: [
          "Optional Idempotency-Key header: 1–100 characters from A-Z, a-z, 0-9, underscore and hyphen.",
          "Repeating an idempotency key for the same account returns HTTP 409 DUPLICATE_EXECUTION with existing execution metadata.",
          "Request body limit is 4,000,000 bytes. Tool-specific input limits may be smaller.",
          "Each successful or failed execution attempt reserves account quota and credits atomically before computation; failed executions refund the credit.",
        ],
      },
      {
        id: "openapi",
        title: "Generated OpenAPI document",
        paragraphs: [
          "The OpenAPI document is generated from the registry. Fetch it from a running API origin; static copies can drift if not regenerated.",
        ],
        code: [
          {
            title: "Fetch OpenAPI",
            language: "bash",
            code: `curl "$UTILORA_API_URL/api/v1/openapi.json" > openapi.json`,
          },
        ],
        links: [
          { label: "API reference", href: "/developers/api-reference" },
          {
            label: "Try a request in the playground",
            href: "/developers/playground",
          },
        ],
      },
    ],
  },
  authentication: {
    title: "Authentication",
    lead: "Remote execution and account endpoints use scoped bearer API keys. End-user sign-in and OAuth are not configured.",
    sections: [
      {
        id: "bearer-keys",
        title: "Bearer API keys",
        bullets: [
          "Send Authorization: Bearer <key> on every authenticated request.",
          "Keys begin with ut_ and contain 256 bits of random material encoded as URL-safe characters.",
          "The API stores only a SHA-256 digest of each key. The raw key is returned once at creation or rotation.",
          "Each key belongs to an account and carries explicit scopes, an optional expiry and a per-key daily limit.",
        ],
      },
      {
        id: "scopes",
        title: "Scopes",
        table: {
          head: ["Scope", "Grants"],
          rows: [
            [
              "tools:execute",
              "Execute API-capable tools, call /api/v1/auth/status and open remote MCP connections",
            ],
            ["usage:read", "Read daily execution totals from /api/v1/usage"],
            [
              "executions:read",
              "Look up execution metadata by ID for the key's account",
            ],
            [
              "files:write",
              "Upload temporary R2 files (requires configured storage; otherwise 503 STORAGE_NOT_CONFIGURED)",
            ],
            ["files:read", "Download owner-scoped temporary files"],
            ["jobs:write", "Create and cancel processing jobs"],
            ["jobs:read", "Read job status and completed job results"],
          ],
        },
      },
      {
        id: "provisioning",
        title: "Operator provisioning",
        paragraphs: [
          "In the current phase, operators create accounts and API keys through the admin API protected by ADMIN_ACCESS_TOKEN. Self-service signup, browser sessions, social login and OAuth are not configured.",
        ],
        code: [
          {
            title: "Create an account (operator)",
            language: "bash",
            code: `curl -X POST "$UTILORA_API_URL/api/v1/admin/accounts" \\
  -H "Authorization: Bearer $ADMIN_ACCESS_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"id":"<uuid>","dailyLimit":100,"monthlyLimit":1000,"minuteLimit":10,"credits":100}'`,
          },
          {
            title: "Create an API key (operator)",
            language: "bash",
            code: `curl -X POST "$UTILORA_API_URL/api/v1/admin/api-keys" \\
  -H "Authorization: Bearer $ADMIN_ACCESS_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"accountId":"<uuid>","name":"My integration","expiresAt":null,"scopes":["tools:execute","usage:read","executions:read"]}'`,
          },
        ],
        callout: {
          title: "Not yet available",
          text: "Self-service key creation, OAuth authorization for MCP, role-based operator separation and dashboard login are pending. Do not assume those flows exist.",
        },
      },
      {
        id: "key-hygiene",
        title: "Key handling in the playground",
        bullets: [
          "The browser playground keeps your key in component memory only.",
          "Keys are never written to URLs, localStorage, logs or shareable previews.",
          "Rotating or revoking a key is done by an operator through the admin API.",
        ],
      },
    ],
  },
  tools: {
    title: "Tool catalog",
    lead: "Published and validated tool contracts from the ZappyKit registry. Each contract page includes input and output schemas, examples, limits and callable interfaces.",
    sections: [],
  },
  "api-reference": {
    title: "API reference",
    lead: "Reference for the versioned REST API and every published tool endpoint, generated from the canonical registry.",
    sections: [],
  },
  playground: {
    title: "API playground",
    lead: "Send a real authenticated request to the configured ZappyKit API. Nothing is simulated: if the request fails, you see the real error and status.",
    sections: [],
  },
  mcp: {
    title: "MCP overview",
    lead: "ZappyKit ships a local stdio MCP server and a remote Streamable HTTP MCP server built with the official TypeScript MCP SDK.",
    sections: [
      {
        id: "two-transports",
        title: "Two ways to connect",
        table: {
          head: ["Surface", "Transport", "Authentication", "Execution path"],
          rows: [
            [
              "Local MCP",
              "stdio",
              "None (local process)",
              "Calls the shared runtime directly in Node",
            ],
            [
              "Remote MCP",
              "Streamable HTTP",
              "Bearer ut_ API key",
              "Delegates to POST /api/v1/tools/:id/execute",
            ],
          ],
        },
        paragraphs: [
          "Remote MCP never bypasses REST authorization or quota enforcement: every remote tool call goes through the API. Local MCP runs the same validated runtime code without a network request.",
        ],
      },
      {
        id: "exposed-tools",
        title: "Tools exposed over MCP",
        bullets: [
          "The canonical registry drives discovery. Examples of directly registered tool names include percentage_calculator, unit_converter, word_counter, json_formatter, qr_generator, image_inspector, sha256_checksum, uuid_generator, base64_converter, url_converter, csv_inspector, text_diff and the nine Phase 8 developer group tools (developer_json through developer_devops).",
          "Discovery tools are also registered: search_tools, list_categories and get_tool_details.",
          "Tool names and argument names are identical to the canonical registry IDs and input schemas.",
        ],
      },
      {
        id: "compatibility",
        title: "Verification status",
        bullets: [
          "Verified: local stdio SDK initialization, tool listing and execution; remote Streamable HTTP initialization, listing and execution against a local API Worker with D1.",
          "Unverified: specific third-party AI clients or hosted agent platforms. Test your client before relying on it.",
          "Not implemented: OAuth authorization, dynamic client registration and protocol v2 authorization flows.",
        ],
        links: [
          { label: "Local MCP setup", href: "/developers/mcp/local" },
          { label: "Remote MCP setup", href: "/developers/mcp/remote" },
          { label: "Agent Hub", href: "/agents" },
        ],
      },
    ],
  },
  "mcp/local": {
    title: "Local MCP",
    lead: "Run ZappyKit's stdio MCP server from a local MCP client. Tool calls stay on your machine and use the shared runtime directly.",
    sections: [
      {
        id: "configure",
        title: "Client configuration",
        paragraphs: [
          "Configure your MCP client to launch Node with the absolute path to apps/mcp-server/index.ts. Use the repository's installed Node 22+ runtime. The server communicates over stdio, so do not add console output of your own.",
        ],
        code: [
          {
            title: "Generic stdio MCP server configuration",
            language: "json",
            code: `{
  "mcpServers": {
    "utilora-local": {
      "command": "node",
      "args": ["/absolute/path/to/utilora/apps/mcp-server/index.ts"]
    }
  }
}`,
          },
          {
            title: "Direct run for debugging",
            language: "bash",
            code: `node /absolute/path/to/utilora/apps/mcp-server/index.ts`,
          },
        ],
      },
      {
        id: "capabilities",
        title: "Capabilities and limits",
        bullets: [
          "Registers the published tools with their canonical Zod schemas and the discovery tools search_tools, list_categories and get_tool_details.",
          "Accepts validated structured values and explicit byte arrays. It has no arbitrary filesystem, network or shell execution capability.",
          "Returns MCP text content containing the JSON execution result, with isError set when the runtime state is not completed.",
          "File inputs must be supplied as explicit byte arrays within the 1 MB tool limit; the server does not read paths from disk.",
        ],
      },
      {
        id: "verified",
        title: "Verification",
        paragraphs: [
          "The local server was verified with the official MCP SDK for initialization, tool listing and percentage_calculator execution. External client UI compatibility remains unverified — if your client cannot launch a stdio server, check its process permissions first.",
        ],
        links: [
          { label: "Remote MCP", href: "/developers/mcp/remote" },
          { label: "Agent quickstart", href: "/agents/get-started" },
        ],
      },
    ],
  },
  "mcp/remote": {
    title: "Remote MCP",
    lead: "Connect a remote agent to ZappyKit through an authenticated Streamable HTTP MCP endpoint that delegates execution to the REST API.",
    sections: [
      {
        id: "endpoint",
        title: "Endpoint and requirements",
        bullets: [
          "Path: /mcp on the deployed remote MCP Worker origin.",
          "Transport: stateless Streamable HTTP (JSON responses enabled).",
          "Authentication: Authorization: Bearer ut_... containing a valid API key with tools:execute.",
          "If the worker has ALLOWED_ORIGIN configured, browser-origin requests with a different Origin header are rejected with 403.",
          "Every tool call is forwarded to the API Worker configured as API_URL; quota, credits and scopes are enforced there.",
        ],
        code: [
          {
            title: "List tools over remote MCP",
            language: "bash",
            code: `curl -X POST "$UTILORA_MCP_URL/mcp" \\
  -H "Authorization: Bearer $UTILORA_API_KEY" \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json, text/event-stream" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'`,
          },
        ],
      },
      {
        id: "verified",
        title: "Verification and boundaries",
        bullets: [
          "Verified locally: remote MCP initialization, tool listing and execution with a real local API Worker and D1 database.",
          "Not verified: a production deployment or third-party hosted MCP clients.",
          "Not implemented: OAuth discovery, PKCE and dynamic client registration. Use bearer API keys only.",
        ],
        callout: {
          title: "Do not share keys",
          text: "Remote MCP credentials grant access to paid/quota-limited execution. Keep them in server-side secret stores for hosted agents.",
        },
        links: [
          { label: "Local MCP instead", href: "/developers/mcp/local" },
          {
            label: "Authentication details",
            href: "/developers/authentication",
          },
        ],
      },
    ],
  },
  sdk: {
    title: "SDKs",
    lead: "Thin REST clients are available in TypeScript and Python. Both are workspace sources today and have not been published to package registries.",
    sections: [
      {
        id: "available",
        title: "Available clients",
        table: {
          head: ["Client", "Source", "Verified"],
          rows: [
            [
              "TypeScript",
              "packages/sdk-typescript",
              "Unit tests cover discovery, execution, status, usage and error mapping",
            ],
            [
              "Python",
              "sdks/python",
              "Unit tests cover requests, execution and error mapping with the standard library",
            ],
          ],
        },
        links: [
          { label: "TypeScript SDK", href: "/developers/sdk/typescript" },
          { label: "Python SDK", href: "/developers/sdk/python" },
        ],
      },
      {
        id: "common-surface",
        title: "Common methods",
        bullets: [
          "tools() / tools(): list published tools from /api/v1/tools.",
          "search(query): search tools.",
          "describe(id): fetch one tool contract.",
          "execute(id, input): execute a tool. TypeScript also offers executeTyped for inferred types.",
          "status(executionId): fetch execution metadata (requires executions:read).",
          "usage(): fetch daily usage counts (requires usage:read).",
        ],
      },
      {
        id: "distribution",
        title: "Distribution status",
        paragraphs: [
          "Neither SDK is published to npm or PyPI. Use the workspace source in this repository until package publication is explicitly authorized. No install command is shown that would fail.",
        ],
      },
    ],
  },
  "sdk/typescript": {
    title: "TypeScript SDK",
    lead: "A small typed client for the ZappyKit REST API located at packages/sdk-typescript.",
    sections: [
      {
        id: "usage",
        title: "Basic usage",
        code: [
          {
            title: "Discovery and typed execution",
            language: "typescript",
            code: `import { UtiloraClient, UtiloraError } from "@utilora/sdk-typescript";

const client = new UtiloraClient(
  process.env.UTILORA_API_URL!,
  process.env.UTILORA_API_KEY,
);

const tools = await client.tools();

try {
  const result = await client.executeTyped(
    "percentage_calculator",
    { mode: "of", a: 20, b: 150 },
  );
  console.log(result.output); // { value: 30 }
} catch (error) {
  if (error instanceof UtiloraError) {
    console.error(error.status, error.code);
  }
}`,
          },
        ],
      },
      {
        id: "configuration",
        title: "Configuration and errors",
        bullets: [
          "Constructor: new UtiloraClient(baseUrl, apiKey?, timeout?) with a default 10,000 ms timeout.",
          "Methods: tools, search, describe, execute, executeTyped, status and usage.",
          "execute accepts an optional AbortSignal and combines it with the request timeout.",
          "Non-2xx responses throw UtiloraError with status, code and message.",
          "The package is private in the workspace and not published to npm.",
        ],
      },
      {
        id: "limitations",
        title: "Limitations",
        bullets: [
          "No automatic retry: writes are not retried because idempotency is not automatic.",
          "Request bodies are JSON only; binary tool inputs use the tool's explicit byte-array contract.",
          "Generated per-tool SDK types beyond registry ToolInput/ToolOutput are pending.",
        ],
      },
    ],
  },
  "sdk/python": {
    title: "Python SDK",
    lead: "A dependency-free Python client in sdks/python/utilora using urllib from the standard library.",
    sections: [
      {
        id: "usage",
        title: "Basic usage",
        code: [
          {
            title: "Execute a tool",
            language: "python",
            code: `import os
from utilora import Client, UtiloraError

client = Client(
    os.environ["UTILORA_API_URL"],
    os.environ.get("UTILORA_API_KEY"),
)

tools = client.tools()
print(client.execute("percentage_calculator", {"mode": "of", "a": 20, "b": 150}))

try:
    client.usage()
except UtiloraError as error:
    print(error.status, error.code)`,
          },
        ],
      },
      {
        id: "details",
        title: "Configuration and behavior",
        bullets: [
          "Constructor: Client(base_url, api_key=None, timeout=10).",
          "Methods: tools(), search(query), describe(tool_id), execute(tool_id, inputs), status(execution_id), usage().",
          "Uses only the Python standard library; no extra dependencies.",
          "HTTP errors raise UtiloraError with status and code parsed from the API error envelope.",
          "Source lives under sdks/python and is not published to PyPI.",
        ],
      },
      {
        id: "tests",
        title: "Verification",
        paragraphs: [
          "Unit tests use an in-process fake HTTP layer and verify request paths, headers, JSON bodies and error mapping. Run them with PYTHONPATH=sdks/python python3 -m unittest discover -s sdks/python/tests.",
        ],
      },
    ],
  },
  cli: {
    title: "CLI",
    lead: "The ZappyKit command line runs tools locally in Node or calls the remote API with --remote.",
    sections: [
      {
        id: "commands",
        title: "Commands",
        code: [
          {
            title: "Discover and run",
            language: "bash",
            code: `# List or search local tool contracts
node packages/cli/index.ts tools list
node packages/cli/index.ts tools search percentage
node packages/cli/index.ts tools describe percentage_calculator

# Local execution using a JSON input file or stdin
node packages/cli/index.ts tools execute percentage_calculator --input input.json

# Authenticated remote execution
UTILORA_API_URL=http://localhost:8787 UTILORA_API_KEY=... \\
  node packages/cli/index.ts tools execute percentage_calculator --input input.json --remote

# Usage for the account behind the key
UTILORA_API_URL=http://localhost:8787 UTILORA_API_KEY=... \\
  node packages/cli/index.ts usage

# Start the local stdio MCP server
node packages/cli/index.ts mcp start`,
          },
        ],
      },
      {
        id: "behavior",
        title: "Behavior",
        bullets: [
          "Outputs structured JSON to stdout. Errors are printed as JSON with a nonzero exit code.",
          "Local execution uses the shared Node runtime and does not need an API key.",
          "Remote execution sets the Authorization header through the TypeScript SDK.",
          "The CLI package is not published to npm; run it from the workspace.",
        ],
      },
    ],
  },
  integrations: {
    title: "Integrations",
    lead: "Which ways of connecting to ZappyKit are verified, which are unverified, and what does not exist yet.",
    sections: [
      {
        id: "matrix",
        title: "Compatibility matrix",
        table: {
          head: ["Surface", "Status", "Evidence / boundary"],
          rows: [
            [
              "REST API",
              "Verified locally",
              "Worker tests exercise auth, execution, quotas, idempotency and metadata against local D1",
            ],
            [
              "Local stdio MCP",
              "Verified locally",
              "Official SDK initialization, listing and execution passed; external MCP client UIs unverified",
            ],
            [
              "Remote Streamable HTTP MCP",
              "Verified locally",
              "Initialization, listing and execution passed with local API Worker; production deployment unverified",
            ],
            [
              "TypeScript SDK",
              "Verified by unit tests",
              "Workspace source; not published",
            ],
            [
              "Python SDK",
              "Verified by unit tests",
              "Workspace source; not published",
            ],
            [
              "CLI",
              "Verified by unit tests",
              "Workspace source; not published",
            ],
            [
              "Browser API playground",
              "Implemented",
              "Calls the configured remote API with the key you enter; requires a running API origin",
            ],
            [
              "Specific AI chat clients",
              "Unverified",
              "No client-specific compatibility is claimed",
            ],
            [
              "OAuth / PKCE for MCP",
              "Not implemented",
              "Use bearer API keys; OAuth requires configuration and a protocol upgrade",
            ],
            [
              "Webhooks and event triggers",
              "Not implemented",
              "Not part of Phase 1",
            ],
          ],
        },
      },
      {
        id: "choose",
        title: "Choosing an integration",
        bullets: [
          "Local desktop agents that can launch a stdio process: use Local MCP.",
          "Hosted or remote agents: use Remote MCP or direct REST calls with a scoped key stored server-side.",
          "Scripts and terminal workflows: use the CLI.",
          "Applications: use the TypeScript or Python REST client.",
        ],
        links: [
          { label: "Local MCP", href: "/developers/mcp/local" },
          { label: "Remote MCP", href: "/developers/mcp/remote" },
          { label: "Agent Hub", href: "/agents" },
        ],
      },
    ],
  },
  errors: {
    title: "Errors",
    lead: "Stable error codes returned by the API and shared runtime, with safe recovery guidance.",
    sections: [
      {
        id: "error-envelope",
        title: "API error envelope",
        paragraphs: [
          "Gateway-level errors use a top-level error object. Tool execution errors return the runtime result shape with state failed and an error object, usually with HTTP 422.",
        ],
        code: [
          {
            title: "Gateway error",
            language: "json",
            code: `{ "error": { "code": "INVALID_INPUT", "message": "Request failed" } }`,
          },
          {
            title: "Execution failure",
            language: "json",
            code: `{
  "id": "uuid",
  "state": "failed",
  "error": { "code": "EXECUTION_FAILED", "message": "The tool could not process the input. Check the values and format." },
  "durationMs": 1
}`,
          },
        ],
      },
      {
        id: "codes",
        title: "Error code reference",
        table: {
          head: ["Code", "HTTP", "Meaning / recovery"],
          rows: [
            [
              "INVALID_INPUT",
              "400 / 422",
              "Input or query failed schema validation. Inspect the tool contract and fix the payload.",
            ],
            [
              "INVALID_IDEMPOTENCY_KEY",
              "400",
              "Idempotency-Key must be 1–100 URL-safe characters (letters, digits, _ or -).",
            ],
            [
              "UNAUTHORIZED",
              "401",
              "Missing, malformed, revoked or expired bearer key. Check Authorization.",
            ],
            [
              "FORBIDDEN",
              "403",
              "Key lacks the required scope or Origin is not allowed on remote MCP.",
            ],
            [
              "NOT_FOUND",
              "404",
              "Tool, execution or route does not exist for this caller.",
            ],
            [
              "DUPLICATE_EXECUTION",
              "409",
              "Idempotency key was already used; use the returned execution metadata.",
            ],
            [
              "INPUT_LIMIT",
              "413 / runtime",
              "Request or tool input exceeds the byte limit.",
            ],
            [
              "QUOTA_EXCEEDED",
              "429",
              "Daily, monthly, minute limit or credits exhausted. Wait or ask an operator.",
            ],
            [
              "RATE_LIMITED",
              "429",
              "Edge rate limiter rejected the request. Back off and retry later.",
            ],
            [
              "UNAVAILABLE",
              "503",
              "Tool disabled by feature flag or service temporarily unavailable.",
            ],
            [
              "INTERNAL_ERROR",
              "500",
              "Unexpected server error. Safe generic message returned; retry with backoff if appropriate.",
            ],
            [
              "TIMEOUT / CANCELLED / OUTPUT_LIMIT",
              "Runtime state",
              "Execution stopped or result exceeded limits. Reduce input scope.",
            ],
          ],
        },
      },
      {
        id: "runtime-states",
        title: "Runtime states",
        paragraphs: [
          "Every execution returns one of completed, failed, cancelled or timed-out. Browser tools also surface INVALID_INPUT, INPUT_LIMIT, OUTPUT_LIMIT, EXECUTION_FAILED and CANCELLED without network transport.",
        ],
      },
    ],
  },
  "rate-limits": {
    title: "Rate limits & quotas",
    lead: "ZappyKit separates optional edge rate limiting from per-account quotas and credits enforced atomically in D1.",
    sections: [
      {
        id: "account-quotas",
        title: "Per-account quotas",
        bullets: [
          "Each account has minuteLimit, dailyLimit and monthlyLimit values and a credits balance.",
          "Before computing a tool, the API atomically reserves a slot in D1. If any limit is exceeded, it returns HTTP 429 QUOTA_EXCEEDED and does not run the tool.",
          "A failed execution refunds its reserved credit; settlement is idempotent.",
          "Each published tool currently declares a credit cost of 1 per remote call.",
        ],
        callout: {
          title: "Production values are configuration",
          text: "The limits for a specific deployment are configured per account by operators. No public price or final production quota is promised by this page.",
        },
      },
      {
        id: "edge-limits",
        title: "Edge rate limits",
        paragraphs: [
          "When PUBLIC_RATE_LIMIT or FEEDBACK_RATE_LIMIT bindings are configured on the API Worker, requests are limited by a hash of the connecting IP. If the binding is absent, this layer is not active. Limits return HTTP 429 RATE_LIMITED.",
        ],
      },
      {
        id: "retries",
        title: "Retry guidance",
        bullets: [
          "Do not blindly retry 409 DUPLICATE_EXECUTION; read the returned execution metadata instead.",
          "For 429, use exponential backoff with jitter and respect the quota period before retrying.",
          "For 5xx responses, retry a small number of times with backoff. Use Idempotency-Key on execution retries to avoid duplicate charges.",
        ],
      },
    ],
  },
  changelog: {
    title: "Developer changelog",
    lead: "Verified changes to the developer surfaces, SDKs, MCP and documentation. Dates reflect this repository's development history.",
    sections: [
      {
        id: "phase-1",
        title: "Phase 1 — Product UI/UX foundation",
        paragraphs: [
          "2026-12-21 · UI and organization release. REST API, MCP contracts and the 12 tool schemas remain compatible.",
        ],
        bullets: [
          "Canonical category metadata expanded, editorial collections added, and registry validation now checks topics and collections.",
          "Developer portal reorganized with sidebar navigation, documentation search, table of contents, generated tool contract pages, API reference and an upgraded real API playground.",
          "Agent Hub added with searchable agent tool directory, schema pages, MCP guidance and tested-versus-unverified integration matrix.",
          "Local workspace expanded with collections, saved files, projects, download history and workflow history.",
          "CLI, SDK and MCP command references corrected to match verified workspace commands; package publication status is stated explicitly.",
        ],
      },
      {
        id: "phase-0",
        title: "Phase 0 — Verified toolkit foundation",
        paragraphs: [
          "Initial foundation: 12 validated tools, shared runtime, REST Worker with D1 accounting, local and remote MCP servers, TypeScript and Python clients, CLI, reference workflow and browser/native interfaces.",
        ],
      },
    ],
  },
  "api-keys": {
    title: "API keys",
    lead: "API keys are operator-provisioned in this phase. Self-service key management is not enabled yet.",
    sections: [
      {
        id: "current-flow",
        title: "Current key lifecycle",
        bullets: [
          "An operator creates an account and issues a scoped key through the admin API.",
          "The raw key is shown once. ZappyKit stores only its SHA-256 digest, metadata and last-used timestamp.",
          "Operators can rotate a key (new secret, old key revoked) or revoke a key.",
          "Keys support seven scopes (tools:execute, usage:read, executions:read, files:write, files:read, jobs:write, jobs:read), an optional expiry and a per-key daily limit.",
        ],
      },
      {
        id: "self-service",
        title: "Not yet available",
        paragraphs: [
          "A self-service key dashboard, signed-in developer accounts, key naming UI, per-key usage charts and role-based team access are not configured. No fake key table or creation button is shown here.",
        ],
        links: [
          {
            label: "Authentication details",
            href: "/developers/authentication",
          },
          { label: "Usage lookup", href: "/developers/usage" },
        ],
      },
    ],
  },
  settings: {
    title: "Developer settings",
    lead: "Developer accounts are not signed in on this deployment. This page describes the real configuration boundary.",
    sections: [
      {
        id: "configured",
        title: "What is configured",
        bullets: [
          "Operator-provisioned accounts and scoped API keys through the admin API.",
          "Account quota values and credits stored in D1.",
          "Public local workspace preferences (theme, privacy) that work without an account at /settings.",
        ],
      },
      {
        id: "not-configured",
        title: "What is not configured",
        bullets: [
          "Developer sign-in, team memberships, billing and plan changes.",
          "Email or webhook notifications for quota events.",
          "Self-service rotation, revocation or key naming from this portal.",
        ],
        links: [{ label: "Open local settings", href: "/settings" }],
      },
    ],
  },
};

export type DeveloperCustomSlug =
  | "tools"
  | "api-reference"
  | "playground"
  | "dashboard"
  | "usage"
  | "executions";

export const developerContentPages = developerPages;
