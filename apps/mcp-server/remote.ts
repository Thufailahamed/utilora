import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { registry } from "@utilora/tool-registry";
import { registerDiscovery } from "./discovery.ts";
interface Env {
  API_URL: string;
  ALLOWED_ORIGIN?: string;
  /** Serves the design library files. */
  WEB_ORIGIN?: string;
}
export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    if (url.pathname !== "/mcp")
      return new Response("Not found", { status: 404 });
    if (
      request.headers.has("Origin") &&
      request.headers.get("Origin") !== env.ALLOWED_ORIGIN
    )
      return new Response("Forbidden", { status: 403 });
    const token = request.headers.get("Authorization");
    if (!token?.match(/^Bearer ut_[A-Za-z0-9_-]{40,128}$/))
      return new Response("Unauthorized", {
        status: 401,
        headers: { "WWW-Authenticate": "Bearer" },
      });
    const auth = await fetch(new URL("/api/v1/auth/status", env.API_URL), {
      headers: { Authorization: token },
    });
    if (!auth.ok)
      return new Response("Unauthorized", {
        status: auth.status === 401 || auth.status === 403 ? auth.status : 503,
      });
    if (request.method === "POST" && request.body) {
      const reader = request.body.getReader();
      let total = 0;
      const chunks: Uint8Array[] = [];
      try {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          total += chunk.value.byteLength;
          if (total > 4_000_000) {
            await reader.cancel();
            return new Response("Payload too large", { status: 413 });
          }
          chunks.push(chunk.value);
        }
      } finally {
        reader.releaseLock();
      }
      const data = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        data.set(chunk, offset);
        offset += chunk.length;
      }
      request = new Request(request.url, {
        method: request.method,
        headers: request.headers,
        body: data,
      });
    }
    const server = new McpServer({ name: "utilora", version: "0.0.1" });
    for (const tool of registry.filter((t) =>
      t.platforms.includes("remote-mcp"),
    )) {
      server.registerTool(
        tool.id,
        { description: tool.agentDescription, inputSchema: tool.input },
        async (input: unknown) => {
          const response = await fetch(
            new URL(`/api/v1/tools/${tool.id}/execute`, env.API_URL),
            {
              method: "POST",
              headers: {
                Authorization: token,
                "Content-Type": "application/json",
              },
              body: JSON.stringify(input),
            },
          );
          return {
            content: [{ type: "text" as const, text: await response.text() }],
            isError: !response.ok,
          };
        },
      );
    }
    registerDiscovery(server, "remote-mcp", env.WEB_ORIGIN);
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    await server.connect(transport);
    try {
      return await transport.handleRequest(request);
    } finally {
      await server.close();
    }
  },
};
