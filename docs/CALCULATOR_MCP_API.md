# Calculators across the API, MCP, SDK and CLI

Every calculator is a pure tool, so it is exposed on every interface that the
registry supports: REST API, remote MCP, local MCP, TypeScript/Python SDK and
CLI. There is no separate calculator backend.

## Exposure counts (after Phase 6)

| Surface            | Tools | Notes                                                                            |
| ------------------ | ----- | -------------------------------------------------------------------------------- |
| Canonical registry | 645   | 399 are calculators (398 Phase 6 specs + the pre-existing percentage calculator) |
| REST API           | 559   | tools whose platform declaration includes `api`                                  |
| Local MCP          | 648   | 645 tools + 3 discovery tools                                                    |
| Remote MCP         | 562   | 559 remotely executable tools + 3 discovery tools                                |

## REST API

`POST /api/v1/tools/<toolId>/execute` with an operator-issued API key and the
`tools:execute` permission scope. The request body is the calculator input
object; the response contains the typed output.

```bash
curl -X POST "http://localhost:8787/api/v1/tools/basic_calculator/execute" \
  -H "Authorization: Bearer $UTILORA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"expression":"12 + 8 * 3"}'
```

Discovery: `GET /api/v1/tools` lists every API-enabled tool; schemas are
available from the tool metadata endpoint.

## MCP

Local (stdio) server: `node packages/cli/index.ts mcp start`.
Remote MCP: the Worker endpoint with the same tool contracts.

```json
{
  "name": "basic_calculator",
  "arguments": { "expression": "12 + 8 * 3" }
}
```

The tool name is the calculator id and the arguments are exactly the input
fields documented on the calculator page.

## SDK

```ts
import { UtiloraClient } from "@utilora/sdk-typescript";

const client = new UtiloraClient(
  process.env.UTILORA_API_URL!,
  process.env.UTILORA_API_KEY!,
);
const result = await client.execute("basic_calculator", {
  expression: "12 + 8 * 3",
});
```

The Python SDK follows the same tool-id and input contract.

## CLI

```bash
node packages/cli/index.ts tools list
node packages/cli/index.ts tools search circle
node packages/cli/index.ts tools describe circle_area_calculator
echo '{"radius":3}' > input.json
node packages/cli/index.ts tools execute circle_area_calculator --input input.json
node packages/cli/index.ts tools execute circle_area_calculator --input input.json --remote
```

`--remote` uses `UTILORA_API_URL` and `UTILORA_API_KEY`. Without it the CLI runs
the shared registry locally.

## Agent use

Calculator names, ids, descriptions, input schemas and output schemas are
discovery metadata. An agent can pick a calculator by capability, supply the
typed fields and read the declared outputs. Calculators have no side effects,
no file access and no network access, and they never require secrets.

## Not exposed

Nothing calculator-specific is blocked: there are no local-only calculator
capabilities. Native iOS/Android exposure remains declarative until native work
is authorized, as with every other tool.
