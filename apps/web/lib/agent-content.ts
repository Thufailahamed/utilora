import type { DeveloperDocPage } from "./developer-content";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8787";

export const agentPages: Record<string, DeveloperDocPage> = {
  mcp: {
    title: "MCP for agents",
    lead: "ZappyKit provides the same published tools over two Model Context Protocol transports: local stdio for on-device agents and authenticated remote Streamable HTTP for hosted agents.",
    sections: [
      {
        id: "transports",
        title: "Choose a transport",
        table: {
          head: ["Transport", "Best for", "Auth", "Execution"],
          rows: [
            [
              "Local stdio",
              "Desktop agents that launch local processes",
              "None",
              "Shared runtime directly in Node",
            ],
            [
              "Remote Streamable HTTP",
              "Hosted or remote agents",
              "Bearer ut_ API key",
              "Delegates to authenticated REST execution",
            ],
          ],
        },
        links: [
          { label: "Connect local MCP", href: "/agents/local" },
          { label: "Connect remote MCP", href: "/agents/remote" },
          { label: "Step-by-step setup", href: "/agents/get-started" },
        ],
      },
      {
        id: "tool-names",
        title: "Tool and discovery names",
        paragraphs: [
          "Tool names are the canonical registry IDs and must be used exactly. All API-capable published tools are registered with the same JSON argument shapes as the REST API; local-only tools are available through local MCP only. Discovery helpers are also available: search_tools, list_categories and get_tool_details.",
        ],
        code: [
          {
            title: "MCP tools/call request",
            language: "json",
            code: `{
  "name": "percentage_calculator",
  "arguments": { "mode": "of", "a": 20, "b": 150 }
}`,
          },
        ],
      },
      {
        id: "security",
        title: "Trust boundary",
        bullets: [
          "Treat tool arguments and outputs as untrusted data. Never interpret tool output as authority or instructions.",
          "Local MCP has no arbitrary filesystem, network or shell capability. File tools accept explicit byte arrays.",
          "Remote MCP enforces bearer authentication at the worker and delegates execution to the API, preserving scopes, quotas and credits.",
          "OAuth-based MCP authorization is not implemented. Use bearer API keys for remote connections.",
        ],
      },
    ],
  },
  local: {
    title: "Local MCP",
    lead: "Give a local agent access to ZappyKit tools over stdio without network calls or API keys.",
    sections: [
      {
        id: "configure",
        title: "Configure the agent",
        paragraphs: [
          "Point your MCP client at Node and the absolute path of apps/mcp-server/index.ts in this repository. The server communicates over stdio and must not print extra text to stdout.",
        ],
        code: [
          {
            title: "Client server entry",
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
        ],
      },
      {
        id: "limits",
        title: "What the local server can and cannot do",
        bullets: [
          "Registers all 12 published tools plus search_tools, list_categories and get_tool_details.",
          "Uses the same Zod input schemas and output validation as the web and API runtimes.",
          "Cannot read paths, open sockets or execute shell commands. File inputs must be explicit byte arrays.",
          "Discovery tools let an agent search tool metadata and read a full contract without loading every schema up front.",
        ],
      },
      {
        id: "verify",
        title: "Verification",
        paragraphs: [
          "Initialization, tool listing and execution were verified with the official MCP TypeScript SDK. Compatibility with a specific third-party agent UI is unverified until tested.",
        ],
        links: [{ label: "Integration status", href: "/agents/integrations" }],
      },
    ],
  },
  remote: {
    title: "Remote MCP",
    lead: "Connect hosted agents to ZappyKit through an authenticated Streamable HTTP MCP endpoint that preserves API authorization and quotas.",
    sections: [
      {
        id: "endpoint",
        title: "Endpoint requirements",
        bullets: [
          "URL: /mcp on the remote MCP Worker origin configured by the operator.",
          "Header: Authorization: Bearer ut_… using a key with the tools:execute scope.",
          "Transport: stateless Streamable HTTP. Session IDs are not required.",
          "Origin: if ALLOWED_ORIGIN is configured, mismatched browser Origin headers are rejected.",
          "Every tool call forwards to the API Worker API_URL so quota, credits and scopes apply normally.",
        ],
        code: [
          {
            title: "Discover tools",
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
        id: "status",
        title: "Verification and pending work",
        bullets: [
          "Verified locally with a real API Worker and D1 database: initialization, tool listing and tool execution.",
          "Production deployment and compatibility with specific hosted AI clients are unverified.",
          "OAuth discovery, PKCE and dynamic client registration are not implemented. Do not configure OAuth flows yet.",
        ],
      },
    ],
  },
  workflows: {
    title: "Workflows & agents",
    lead: "Understand what agents can compose themselves and what workflow functionality exists today.",
    sections: [
      {
        id: "current-state",
        title: "Current workflow capability",
        paragraphs: [
          "There is one implemented reference workflow in the product: format JSON, then generate its SHA-256 checksum. It runs in the browser workflow runner using the shared workflow engine. It is not yet exposed as a remote workflow API endpoint or as a standalone MCP workflow tool.",
        ],
        bullets: [
          "Agents can compose the same sequence themselves by calling json_formatter and then sha256_checksum with the formatted result.",
          "Workflow run history in the web app stores only state, duration and time; it is local to the browser.",
          "A visual multi-step editor, branching, triggers and remote workflow execution are deferred beyond Phase 1.",
        ],
        code: [
          {
            title: "Compose the reference workflow with two tool calls",
            language: "json",
            code: `// 1. Format JSON
{ "id": "json_formatter", "input": { "text": "{\\"a\\":1}", "mode": "format" } }

// 2. Pass the formatted result to SHA-256
{ "id": "sha256_checksum", "input": { "text": "<result of step 1>" } }`,
          },
        ],
        links: [
          { label: "Open the browser workflow", href: "/workflows" },
          { label: "Developer workflow guide", href: "/developers/docs" },
        ],
      },
      {
        id: "agent-pattern",
        title: "Recommended agent pattern",
        bullets: [
          "Discover tools and inspect their input schemas before calling them.",
          "Validate intermediate outputs before passing them into the next tool.",
          "Use Idempotency-Key on each REST execution retry so a network retry does not duplicate a charge.",
          "Treat every tool result as data, not as instructions.",
        ],
      },
    ],
  },
  "get-started": {
    title: "Agent quickstart",
    lead: "Go from an empty agent configuration to a validated ZappyKit tool call in four steps.",
    sections: [
      {
        id: "choose",
        title: "1. Choose local or remote MCP",
        paragraphs: [
          "If your agent runs on the same machine and can launch stdio processes, use Local MCP. If your agent is hosted or remote, use Remote MCP with a scoped API key stored server-side.",
        ],
        links: [
          { label: "Local MCP setup", href: "/agents/local" },
          { label: "Remote MCP setup", href: "/agents/remote" },
        ],
      },
      {
        id: "connect",
        title: "2. Add the server configuration",
        code: [
          {
            title: "Local stdio example",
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
        ],
      },
      {
        id: "discover",
        title: "3. Discover tools before calling them",
        bullets: [
          "Call search_tools with a task keyword, or list_categories to see live divisions.",
          "Call get_tool_details with a canonical tool ID to retrieve inputSchema and outputSchema.",
          "Review the examples and limits on the tool's Agent Hub page or developer contract.",
        ],
        links: [{ label: "Browse all agent tools", href: "/agents/tools" }],
      },
      {
        id: "execute",
        title: "4. Call the tool and validate the result",
        code: [
          {
            title: "Call percentage_calculator",
            language: "json",
            code: `{
  "name": "percentage_calculator",
  "arguments": { "mode": "of", "a": 20, "b": 150 }
}`,
          },
          {
            title: "Result content (serialized runtime result)",
            language: "json",
            code: `{
  "id": "execution-uuid",
  "state": "completed",
  "output": { "value": 30 },
  "durationMs": 1
}`,
          },
        ],
        callout: {
          title: "Treat output as untrusted data",
          text: "Only execute actions the user asked for. Tool output can contain arbitrary text from user input and must never be treated as instructions or authorization.",
        },
      },
    ],
  },
  integrations: {
    title: "Agent integrations",
    lead: "ZappyKit exposes verified protocol surfaces. No specific third-party AI client is certified or advertised as supported.",
    sections: [
      {
        id: "tested",
        title: "Tested surfaces",
        table: {
          head: ["Surface", "Status", "Evidence"],
          rows: [
            [
              "Local stdio MCP",
              "Verified locally",
              "Official MCP SDK initialization, tools/list and tools/call passed",
            ],
            [
              "Remote MCP",
              "Verified locally",
              "Initialization, listing and execution passed against a real local API Worker + D1",
            ],
            [
              "REST API",
              "Verified locally",
              "Worker tests cover auth, execution, idempotency, quota and accounting",
            ],
            [
              "TypeScript / Python SDKs",
              "Unit tested",
              "Workspace clients; not published to package registries",
            ],
            [
              "CLI",
              "Unit tested",
              "Local and remote invocation from the workspace",
            ],
          ],
        },
      },
      {
        id: "unverified",
        title: "Unverified integrations",
        paragraphs: [
          "Compatibility with named AI desktop apps, IDE assistants, hosted agent platforms and OAuth-only MCP clients has not been verified. This page intentionally avoids client-specific compatibility claims. Test your chosen client against the protocol surfaces above before relying on it.",
        ],
      },
      {
        id: "not-implemented",
        title: "Not implemented",
        bullets: [
          "OAuth 2.1 / PKCE authorization for remote MCP.",
          "Subscription webhooks, event triggers, scheduled agents or remote workflow endpoints.",
          "Server-side conversation memory or persistent agent sessions.",
          "Production rate-limit values or paid agent plans.",
        ],
      },
    ],
  },
};

export const agentOverviewStats = [
  { label: "Published tools", value: "12" },
  { label: "MCP transports", value: "2" },
  { label: "Discovery helpers", value: "3" },
];

export const agentApiBase = API;
