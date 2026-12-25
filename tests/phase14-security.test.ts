import { describe, expect, it } from "vitest";
import { gzipSync } from "fflate";
import { gunzipBytes } from "../packages/archive-engine/index.ts";
import {
  validateHttpUrl,
  validateWebSocketUrl,
} from "../packages/text-engine/developer/api.ts";
import { regexTest } from "../packages/text-engine/developer/debugging.ts";
import { execute } from "../packages/tool-runtime/index.ts";
import { getTool, registry } from "../packages/tool-registry/index.ts";
import { PDF_TOOL_SCHEMAS } from "../packages/sdk-typescript/pdf-tools.generated.ts";

const options = {
  environment: "node" as const,
  randomUUID: () => crypto.randomUUID(),
};

describe("Phase 14 security regressions", () => {
  it("rejects catastrophic regex shapes and bounds untrusted input", () => {
    for (const pattern of [
      "^(a|a)*$",
      "(a|aa)+$",
      "(a+)+$",
      "(?=a)a",
      "(?<=a)a",
      "(a)\\1",
      "a{100000}",
    ]) {
      const start = performance.now();
      expect(() =>
        regexTest({
          pattern,
          flags: "g",
          input: `${"a".repeat(60)}!`,
          replacement: "",
        }),
      ).toThrow();
      expect(performance.now() - start).toBeLessThan(100);
    }
    const safe = regexTest({
      pattern: "\\d+",
      flags: "g",
      input: "a1 b22",
      replacement: "#",
    });
    expect(safe.output).toContain("2 match(es)");
    expect(() =>
      regexTest({
        pattern: "a",
        flags: "g",
        input: "a".repeat(25_001),
        replacement: "",
      }),
    ).toThrow();
  });

  it("blocks private, loopback, mapped-IPv4 and single-label network destinations", () => {
    for (const url of [
      "http://[::ffff:127.0.0.1]/",
      "http://[::ffff:169.254.169.254]/",
      "http://[::1]/",
      "http://[::]/",
      "http://[fd00::1]/",
      "http://[fe80::1]/",
      "http://[ff02::1]/",
      "http://127.0.0.1/",
      "http://10.0.0.1/",
      "http://169.254.169.254/",
      "http://192.168.1.10/",
      "http://172.16.0.1/",
      "http://100.64.0.1/",
      "http://0.0.0.0/",
      "http://2130706433/",
      "http://0x7f000001/",
      "http://localhost./",
      "http://router/",
      "http://service.internal/",
      "http://user:pass@example.com/",
    ]) {
      expect(() => validateHttpUrl(url), url).toThrow();
    }
    expect(validateHttpUrl("https://example.com/path").hostname).toBe(
      "example.com",
    );
    expect(validateHttpUrl("http://8.8.8.8/").hostname).toBe("8.8.8.8");
    expect(validateHttpUrl("http://[2606:4700:4700::1111]/").hostname).toBe(
      "[2606:4700:4700::1111]",
    );
    expect(() => validateHttpUrl("ftp://example.com/")).toThrow();
    expect(() => validateHttpUrl("data:text/plain,hi")).toThrow();
    expect(validateHttpUrl("data:text/plain,hi", true).protocol).toBe("data:");

    for (const url of [
      "ws://[::1]:8080/",
      "ws://169.254.169.254/",
      "ws://[::ffff:127.0.0.1]/",
      "ws://192.168.0.2/",
      "wss://localhost/",
      "wss://printer/",
    ]) {
      expect(() => validateWebSocketUrl(url), url).toThrow();
    }
    expect(validateWebSocketUrl("wss://example.com/socket").hostname).toBe(
      "example.com",
    );
  });

  it("does not reach private destinations through the developer_api tool", async () => {
    const tool = getTool("developer_api")!;
    expect(tool.platforms).not.toContain("api");
    expect(tool.platforms).not.toContain("remote-mcp");
    const result = await execute(
      "developer_api",
      {
        ...(tool.example as Record<string, unknown>),
        capability: "http_request",
        method: "GET",
        url: "http://[::ffff:127.0.0.1]/",
        headers: "",
        body: "",
        timeout: 1000,
      },
      options,
    );
    expect(result.state).toBe("failed");
    expect(result.error?.message).toMatch(/private|blocked/i);
  });

  it("aborts gzip inflation as soon as the output limit is exceeded", () => {
    const compressed = gzipSync(new Uint8Array(8 * 1024 * 1024));
    // Forge the trailing ISIZE field to bypass the declared-size preflight.
    const forged = Uint8Array.from(compressed);
    forged.set([0, 0, 0, 0], forged.length - 4);
    const start = performance.now();
    expect(() => gunzipBytes(forged, { maxBytes: 64 * 1024 })).toThrow(
      /decompression limit|too much/i,
    );
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it("keeps raster-capable pdf_compress local-only like its processing metadata", () => {
    const tool = getTool("pdf_compress")!;
    expect(tool.processing?.localOnly).toBe(true);
    expect(tool.processing?.workerCompatible).toBe(false);
    expect(tool.platforms).not.toContain("api");
    expect(tool.platforms).not.toContain("remote-mcp");
    expect(tool.platforms).not.toContain("worker");
    expect(tool.platforms).toEqual(["web", "local-mcp", "cli", "sdk"]);
  });

  it("keeps generated PDF SDK platform metadata equal to the live registry", () => {
    const pdfTools = registry.filter((tool) => tool.category === "pdf");
    expect(Object.keys(PDF_TOOL_SCHEMAS).sort()).toEqual(
      pdfTools.map((tool) => tool.id).sort(),
    );
    for (const tool of pdfTools) {
      const schema = PDF_TOOL_SCHEMAS[
        tool.id as keyof typeof PDF_TOOL_SCHEMAS
      ] as { platforms: string[]; environments: string[] };
      expect(schema.platforms, tool.id).toEqual([...tool.platforms]);
      expect(schema.environments, tool.id).toEqual([...tool.environments]);
    }
  });

  it("never advertises local-only tools on the remote API surface", () => {
    const remote = registry.filter((tool) => tool.platforms.includes("api"));
    expect(remote).toHaveLength(843);
    for (const tool of remote) {
      expect(tool.platforms).toContain("remote-mcp");
      expect(tool.environments).toContain("worker");
      expect(tool.processing?.workerCompatible).not.toBe(false);
    }
    const localOnly = registry.filter(
      (tool) => !tool.platforms.includes("api"),
    );
    expect(localOnly).toHaveLength(88);
    for (const tool of localOnly) {
      expect(tool.platforms).not.toContain("remote-mcp");
    }
  });
});
