// Refuses crawlers that collect pages for AI training, and limits the AI agents
// that answer people's questions. The limit counts per agent and not per
// address, because they use many.
// Regular search engines and link previews are not on these lists.

export type RateLimit = {
  limit(options: { key: string }): Promise<{ success: boolean }>;
};
export type CrawlerEnv = {
  AI_ASSISTANT_RATE_LIMIT?: RateLimit;
  AI_SEARCH_RATE_LIMIT?: RateLimit;
};

/** Collect pages in bulk, mostly for training. Refused. */
export const AI_CRAWLERS = [
  "GPTBot",
  "ClaudeBot",
  "anthropic-ai",
  "CCBot",
  "Bytespider",
  "meta-externalagent",
  "FacebookBot",
  "Amazonbot",
  "AI2Bot",
  "cohere-ai",
  "cohere-training-data-crawler",
  "Diffbot",
  "ImagesiftBot",
  "omgili",
  "Timpibot",
  "PanguBot",
];

/** Answer people's questions and link back here. Allowed up to a limit. */
export const AI_ASSISTANTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "meta-webindexer",
  "meta-externalfetcher",
  "DuckAssistBot",
  "MistralAI-User",
  "YouBot",
  // Not an assistant, but it may also fetch previews of shared links.
  "TikTokSpider",
];

/** Reads whole sections without a pause, so it gets a lower limit. */
export const AI_SLOW_AGENT = "Claude-SearchBot";
/** Seconds between its pages. Matches 20 requests a minute in wrangler.json. */
export const AI_SLOW_DELAY = 3;

export function findAiAgent(userAgent: string | null) {
  const text = userAgent?.toLowerCase();
  if (!text) return null;
  const match = (name: string) => text.includes(name.toLowerCase());
  const crawler = AI_CRAWLERS.find(match);
  if (crawler) return { name: crawler, bulk: true };
  const assistant = AI_ASSISTANTS.find(match);
  return assistant ? { name: assistant, bulk: false } : null;
}

const refuse = (status: number, text: string, headers = {}) =>
  new Response(text, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      // The shared cache must never show this answer to a visitor.
      "Cache-Control": "no-store",
      "Cloudflare-CDN-Cache-Control": "no-store",
      ...headers,
    },
  });

/** Returns 403 for a training crawler, 429 over the limit, otherwise null. */
export async function limitAiAgent(request: Request, env: CrawlerEnv) {
  const agent = findAiAgent(request.headers.get("user-agent"));
  // Crawlers must always be able to read the rules.
  if (!agent || new URL(request.url).pathname === "/robots.txt") return null;
  if (agent.bulk)
    return refuse(403, "AI training crawlers are not allowed here.\n");
  const limiter =
    agent.name === AI_SLOW_AGENT
      ? env.AI_SEARCH_RATE_LIMIT
      : env.AI_ASSISTANT_RATE_LIMIT;
  if (!limiter) return null;
  try {
    if ((await limiter.limit({ key: agent.name })).success) return null;
  } catch {
    // A broken counter must not take pages offline.
    return null;
  }
  return refuse(429, "Too many requests. Try again in a minute.\n", {
    "Retry-After": "60",
  });
}
