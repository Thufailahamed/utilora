import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registry } from "@utilora/tool-registry";
import { registerDiscovery } from "./discovery.ts";
import { execute } from "@utilora/tool-runtime";
import { randomUUID } from "node:crypto";
export function createServer() {
  const server = new McpServer({ name: "utilora", version: "0.0.1" });
  for (const t of registry.filter((t) => t.platforms.includes("local-mcp"))) {
    server.registerTool(
      t.id,
      { description: t.agentDescription, inputSchema: t.input },
      async (input: unknown) => {
        const r = await execute(t.id, input, {
          environment: "node",
          randomUUID,
        });
        return {
          content: [{ type: "text" as const, text: JSON.stringify(r) }],
          isError: r.state !== "completed",
        };
      },
    );
  }
  registerDiscovery(server, "local-mcp", process.env.UTILORA_WEB_ORIGIN);
  return server;
}
const server = createServer();
await server.connect(new StdioServerTransport());
