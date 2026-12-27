import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import robots from "../apps/web/app/robots";
import {
  AI_ASSISTANTS,
  AI_CRAWLERS,
  AI_SLOW_AGENTS,
  AI_SLOW_DELAY,
  findAiAgent,
} from "../apps/web/lib/ai-crawlers";
import { answer } from "../apps/web/lib/edge-cache";

const GPT =
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.4; +https://openai.com/gptbot";
const counter = (max: number) => {
  const seen = new Map<string, number>();
  return {
    limit: vi.fn(async ({ key }: { key: string }) => {
      seen.set(key, (seen.get(key) ?? 0) + 1);
      return { success: seen.get(key)! <= max };
    }),
  };
};
const visit = (agent: string, env = {}, path = "/pdf") => {
  const app = vi.fn(async () => new Response("page"));
  const headers = { "user-agent": agent };
  return answer(
    new Request(`https://utilora.test${path}`, { headers }),
    env,
    app,
  ).then((response) => ({ response, app }));
};

describe("AI crawler limits", () => {
  it("tells crawlers, assistants and everybody else apart", () => {
    for (const name of AI_CRAWLERS)
      expect(findAiAgent(`x ${name}/1.0`)).toEqual({ name, bulk: true });
    for (const name of AI_ASSISTANTS)
      expect(findAiAgent(`x ${name}/1.0`)).toEqual({ name, bulk: false });
    for (const other of [
      null,
      "",
      "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/143.0 Safari/537.36",
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 (Linux; Android 6.0.1) Mobile Safari/537.36 (compatible; GoogleOther)",
      "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
      "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    ])
      expect(findAiAgent(other)).toBeNull();
  });

  it("refuses training crawlers before the app does any work", async () => {
    const env = { AI_ASSISTANT_RATE_LIMIT: counter(9) };
    for (const agent of [GPT, "ClaudeBot/1.0", "CCBot/2.0"]) {
      const { response, app } = await visit(agent, env);
      expect(response.status).toBe(403);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("cloudflare-cdn-cache-control")).toBe(
        "no-store",
      );
      expect(app).not.toHaveBeenCalled();
    }
    // Works without a counter, and the rules stay readable.
    expect((await visit(GPT)).response.status).toBe(403);
    expect((await visit(GPT, env, "/robots.txt")).response.status).toBe(200);
    expect(env.AI_ASSISTANT_RATE_LIMIT.limit).not.toHaveBeenCalled();
  });

  it("limits assistants and never counts visitors or search engines", async () => {
    const env = { AI_ASSISTANT_RATE_LIMIT: counter(1) };
    expect((await visit("ChatGPT-User/1.0", env)).response.status).toBe(200);
    const { response, app } = await visit("ChatGPT-User/1.0", env);
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("60");
    expect(app).not.toHaveBeenCalled();
    // Each agent has its own count.
    expect((await visit("Claude-User/1.0", env)).response.status).toBe(200);
    expect((await visit("Chrome/143.0", env)).response.status).toBe(200);
    expect((await visit("Googlebot/2.1", env)).response.status).toBe(200);
    expect(env.AI_ASSISTANT_RATE_LIMIT.limit).toHaveBeenCalledTimes(3);
  });

  it("gives the busiest search crawlers their own lower limit", async () => {
    const env = {
      AI_ASSISTANT_RATE_LIMIT: counter(9),
      AI_SEARCH_RATE_LIMIT: counter(1),
    };
    for (const name of AI_SLOW_AGENTS) {
      const agent = `Mozilla/5.0 (compatible; ${name}/1.0)`;
      expect((await visit(agent, env)).response.status).toBe(200);
      expect((await visit(agent, env)).response.status).toBe(429);
    }
    expect((await visit("Claude-User/1.0", env)).response.status).toBe(200);
    expect(env.AI_ASSISTANT_RATE_LIMIT.limit).toHaveBeenCalledTimes(1);
  });

  it("keeps serving assistants when the counter is missing or fails", async () => {
    const limit = async () => {
      throw new Error("down");
    };
    const agent = "ChatGPT-User/1.0";
    expect((await visit(agent)).response.status).toBe(200);
    expect(
      (await visit(agent, { AI_ASSISTANT_RATE_LIMIT: { limit } })).response
        .status,
    ).toBe(200);
  });

  it("closes the private pages of Deals but not offers with a similar name", () => {
    const [all] = robots().rules as { disallow: string[] }[];
    const closed = (path: string) =>
      all!.disallow.some((rule) =>
        rule.endsWith("$") ? path === rule.slice(0, -1) : path.startsWith(rule),
      );
    for (const name of [
      "saved",
      "alerts",
      "profile",
      "merchant",
      "desk",
      "search",
    ]) {
      expect(closed(`/deals/${name}`), name).toBe(true);
      expect(closed(`/deals/${name}?q=a`), name).toBe(true);
      expect(closed(`/deals/${name}/a`), name).toBe(true);
      expect(closed(`/deals/${name}top-cat-e8c390`), name).toBe(false);
      expect(closed(`/deals/${name}-cat-e8c390`), name).toBe(false);
    }
  });

  it("closes the site to training crawlers only in robots.txt", () => {
    const [all, ai, other, slow] = robots().rules as {
      userAgent: string | string[];
      allow?: string;
      disallow: string | string[];
      crawlDelay?: number;
    }[];
    expect(all).toMatchObject({ userAgent: "*", allow: "/" });
    expect(all.disallow).not.toContain("/");
    expect(ai).toEqual({ userAgent: AI_CRAWLERS, disallow: "/" });
    expect(other).toEqual({ userAgent: "GoogleOther", disallow: "/" });
    expect(slow).toEqual({
      ...all,
      userAgent: AI_SLOW_AGENTS,
      crawlDelay: AI_SLOW_DELAY,
    });
    expect(all.disallow).toContain("/tech/compare/*?");
    expect(all.disallow).not.toContain("/tech/compare");
  });

  it("has its own counter in each environment", () => {
    const config = JSON.parse(
      readFileSync(
        new URL("../apps/web/wrangler.json", import.meta.url),
        "utf8",
      ),
    );
    // Named environments do not inherit bindings.
    const limits = [config, config.env.staging, config.env.production].flatMap(
      (part) => part.ratelimits,
    );
    expect(limits.map((limit) => limit.name)).toEqual(
      Array(3).fill(["AI_ASSISTANT_RATE_LIMIT", "AI_SEARCH_RATE_LIMIT"]).flat(),
    );
    expect(new Set(limits.map((limit) => limit.namespace_id)).size).toBe(6);
    for (const { name, simple } of limits)
      if (name === "AI_SEARCH_RATE_LIMIT")
        expect(simple.period / simple.limit).toBe(AI_SLOW_DELAY);
  });
});

describe("second address", () => {
  const env = { NEXT_PUBLIC_SITE_URL: "https://zappykit.com" };
  const go = async (url: string, vars = {}, method = "GET") => {
    const app = vi.fn(async () => new Response("page"));
    const response = await answer(new Request(url, { method }), vars, app);
    return { status: response.status, to: response.headers.get("location") };
  };
  const copy = "https://site.example.workers.dev";

  it("sends pages to the main address with their path and query", async () => {
    expect(await go(`${copy}/tech/compare/a-vs-b?show=x`, env)).toEqual({
      status: 301,
      to: "https://zappykit.com/tech/compare/a-vs-b?show=x",
    });
    expect((await go(`${copy}//evil.example/a`, env)).to).toBe(
      "https://zappykit.com//evil.example/a",
    );
  });

  it("leaves the main address, staging and form posts alone", async () => {
    expect((await go("https://zappykit.com/pdf", env)).status).toBe(200);
    expect((await go(`${copy}/pdf`, env, "POST")).status).toBe(200);
    expect((await go(`${copy}/pdf`)).status).toBe(200);
    expect(
      (await go(`${copy}/pdf`, { NEXT_PUBLIC_SITE_URL: copy })).status,
    ).toBe(200);
    expect(
      (await go(`${copy}/pdf`, { ...env, UTILORA_NOINDEX: "true" })).status,
    ).toBe(200);
  });
});
