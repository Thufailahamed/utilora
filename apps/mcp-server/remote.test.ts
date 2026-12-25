import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { afterEach, expect, it, vi } from "vitest";
import worker from "./remote";
const token = "Bearer ut_" + "a".repeat(64);
const env = { API_URL: "https://api.example.org" };
afterEach(() => vi.unstubAllGlobals());
it("rejects missing authorization and disallowed origins", async () => {
  expect(
    (await worker.fetch(new Request("https://mcp.example.org/mcp"), env))
      .status,
  ).toBe(401);
  expect(
    (
      await worker.fetch(
        new Request("https://mcp.example.org/mcp", {
          headers: { Origin: "https://untrusted.example.org" },
        }),
        env,
      )
    ).status,
  ).toBe(403);
});
it("initializes Streamable HTTP and delegates authorized execution to API", async () => {
  const gateway = vi.fn(async (url: URL, init?: RequestInit) => {
    expect(new Headers(init?.headers).get("Authorization")).toBe(token);
    if (url.pathname === "/api/v1/auth/status") return Response.json([]);
    expect(url.pathname).toBe("/api/v1/tools/percentage_calculator/execute");
    expect(JSON.parse(String(init?.body))).toEqual({
      mode: "of",
      a: 20,
      b: 150,
    });
    return Response.json({ state: "completed", output: { value: 30 } });
  });
  vi.stubGlobal("fetch", gateway);
  const transport = new StreamableHTTPClientTransport(
    new URL("https://mcp.example.org/mcp"),
    {
      requestInit: { headers: { Authorization: token } },
      fetch: async (input, init) => worker.fetch(new Request(input, init), env),
    },
  );
  const client = new Client({ name: "remote-test", version: "1.0.0" });
  try {
    await client.connect(transport);
    expect((await client.listTools()).tools.length).toBe(868);
    const discovery = await client.callTool({
      name: "search_templates",
      arguments: { query: "invoice" },
    });
    expect(discovery.content).toEqual([
      expect.objectContaining({
        text: expect.stringContaining("typst-invoice-pro"),
      }),
    ]);
    const schema = await client.callTool({
      name: "get_template_schema",
      arguments: { id: "typst-minimal-cv" },
    });
    expect(schema.content).toEqual([
      expect.objectContaining({ text: expect.stringContaining('"version":1') }),
    ]);
    const r = await client.callTool({
      name: "percentage_calculator",
      arguments: { mode: "of", a: 20, b: 150 },
    });
    expect(r.isError).toBe(false);
    expect(r.content).toEqual([
      expect.objectContaining({ text: expect.stringContaining('"value":30') }),
    ]);
    expect(gateway).toHaveBeenCalled();
  } finally {
    await client.close();
  }
}, 10000);
