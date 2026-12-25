# Agent Hub

Implemented under `apps/web/app/agents` and `apps/web/components/agents`. Content lives in `lib/agent-content.ts`.

## 1. Routes

| Route                         | Purpose                                                                                                            |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `/agents`                     | Overview explaining Utilora for AI agents, stats, local vs remote architecture, example call, compatibility status |
| `/agents/tools`               | Searchable/filterable directory of all 12 published agent tools                                                    |
| `/agents/tools/[tool-id]` ×12 | Machine-readable name, schemas, example request/response, environments, auth, permissions, cost, limits, caveats   |
| `/agents/mcp`                 | MCP overview and transport comparison                                                                              |
| `/agents/local`               | Local stdio MCP setup/config, capabilities, limits, verification                                                   |
| `/agents/remote`              | Remote Streamable HTTP endpoint, auth/Origin rules, verification/pending                                           |
| `/agents/integrations`        | Tested surfaces vs unverified integrations vs not implemented                                                      |
| `/agents/workflows`           | What agents can do with workflows today and what is absent                                                         |
| `/agents/get-started`         | Four-step agent quickstart (choose transport, configure, discover, call)                                           |

`app/agents/[...slug]/page.tsx` is statically generated with `dynamicParams=false`; unknown slugs/tool IDs 404.

## 2. Agent shell and directory

- `AgentShell` uses the same docs grid without a TOC column (2-column desktop, 1-column mobile with `<details>` navigation).
- `AgentNav` groups: Start (Overview, Get started, Tool directory), Connect (MCP overview, Local, Remote, Integrations), Automation (Workflows & agents), Developers (portal, API reference, playground).
- `AgentToolDirectory`:
  - Search via `searchTools(query)` with name/task/alias/typo matching.
  - Category chips with real counts; environment select (Browser/Native/Node/Worker); sort relevance/A–Z.
  - Cards link to agent tool pages and show category, name, monospaced canonical ID, agent description, environments/auth summary, credit cost.
  - Empty state with clear-filters action; only published registry tools appear.

## 3. Tool detail pages

Generated from `metadata(tool)` + tool UI limitations. Each page includes:

- Machine-readable name (`tool.id`), REST operation, MCP registration, version, credits, category.
- **Overview** + description.
- **Metadata table:** environments, authentication (local none / remote bearer with `tools:execute`), permissions, network access, file access, usage cost, input/output byte limits, timeout, side effects, idempotency, cancellation.
- **Input and output schemas** (JSON Schema) and **example MCP `tools/call` request / expected runtime result**.
- **Limitations:** tool-specific limitations from `lib/tool-ui.ts`, remote quota/feature flag note, explicit byte-array caveat for file tools.
- Security callout: treat inputs/outputs as untrusted data, never instructions or authority.
- Links to human tool page, developer contract and API playground.

## 4. Facts the Agent Hub presents

- Tools are registered with canonical names on both local stdio and remote Streamable HTTP MCP servers, with discovery helpers `search_tools`, `list_categories`, `get_tool_details`.
- Local MCP calls the shared runtime directly in Node and has no filesystem/network/shell capability; file inputs are explicit byte arrays.
- Remote MCP checks bearer auth and forwards calls to `POST /api/v1/tools/:id/execute`, preserving API scopes, quota reservation, credits and feature flags.
- Workflows: one browser-executed reference workflow (JSON format → SHA-256) exists, but there is **no remote workflow API/MCP tool** yet; agents compose the two tool calls themselves.
- Compatibility matrix in `/agents/integrations` and `/developers/integrations`: internal protocol surfaces verified locally; specific third-party AI clients are explicitly **unverified**; OAuth/PKCE is **not implemented**.
- Remote MCP production deployment is not claimed; local Worker verification with real API + D1 is documented.

## 5. Testing

- Route sweep covers `/agents`, tools directory, MCP/integrations/workflows/local/remote/get-started and two tool details (full params list includes all 12).
- Axe scan on `/agents`, responsive overflow checks at 320–1920.
- E2E navigates `/agents/tools` → filter “json” → JSON formatter tool page → asserts canonical ID and schema section heading.
- Internal link crawl covers agent links from main pages.

## 6. Known gaps / Phase 2

- Real third-party client certification, OAuth 2.1/PKCE flow, hosted setup snippets per client, and remote workflow execution.
- Agent tool pages do not execute tools directly (by design); use the developer playground or MCP.
