import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";
import { it, expect } from "vitest";
it("initializes local MCP, lists and executes registry tools", async () => {
  const client = new Client({ name: "test", version: "1.0.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("./index.ts", import.meta.url))],
  });
  try {
    await client.connect(transport);
    const list = await client.listTools();
    expect(list.tools).toHaveLength(952);
    const website = await client.callTool({
      name: "search_websites",
      arguments: { q: "free alternatives to Photoshop" },
    });
    expect(JSON.stringify(website.content)).toContain("Photopea");
    const repo = await client.callTool({
      name: "get_repository_setup_guide",
      arguments: { name: "pallets/flask" },
    });
    expect(JSON.stringify(repo.content)).toContain("pip install Flask");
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
    const result = await client.callTool({
      name: "percentage_calculator",
      arguments: { mode: "of", a: 20, b: 150 },
    });
    expect(result.isError).toBe(false);
    expect(result.content).toEqual([
      expect.objectContaining({
        type: "text",
        text: expect.stringContaining('"value":30'),
      }),
    ]);
    const csvResult = await client.callTool({
      name: "csv_to_json",
      arguments: {
        text: "name,score\nAda,36",
        delimiter: ",",
        header: "yes",
        typing: "strings",
      },
    });
    expect(csvResult.isError).toBe(false);
    expect((csvResult.content as { text?: string }[])[0]?.text).toContain(
      '"rowCount":1',
    );
  } finally {
    await client.close();
  }
}, 10000);
