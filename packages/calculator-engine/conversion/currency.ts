/**
 * Currency adapter. Rates are never invented: they come either from an
 * explicitly supplied rate map or from the public Frankfurter API (ECB
 * reference rates). Provider and timestamp are always returned.
 */
import type { ConversionFormatOptions, ConversionResult } from "./core.ts";
import { formatConverted } from "./core.ts";
import { makeResult } from "./specials.ts";

type RatesPayload = {
  base: string;
  date: string;
  rates: Record<string, number>;
  provider: string;
  fetchedAt: string;
  cached: boolean;
};

const memoryCache = new Map<string, RatesPayload>();
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

function parseManualRates(raw: unknown): Record<string, number> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length === 0) return null;
  const rates: Record<string, number> = {};
  for (const [code, value] of entries) {
    const rate = typeof value === "number" ? value : Number(value);
    if (!/^[A-Z]{3}$/.test(code) || !Number.isFinite(rate) || rate <= 0)
      throw new Error(`Invalid manually supplied rate for ${code}.`);
    rates[code] = rate;
  }
  return rates;
}

async function sharedCache(): Promise<Cache | null> {
  try {
    if (typeof caches === "undefined") return null;
    const extension = (caches as unknown as { default?: Cache }).default;
    if (extension) return extension;
    return await caches.open("utilora-currency-v1");
  } catch {
    return null;
  }
}

async function fetchRates(
  base: string,
  date: string | undefined,
  signal?: AbortSignal,
): Promise<RatesPayload> {
  const key = `${base}:${date ?? "latest"}`;
  const cached = memoryCache.get(key);
  if (cached && Date.now() - Date.parse(cached.fetchedAt) < CACHE_TTL_MS)
    return { ...cached, cached: true };
  const url = `https://api.frankfurter.app/${date ? encodeURIComponent(date) : "latest"}?from=${encodeURIComponent(base)}`;
  const cache = await sharedCache();
  const cacheRequest = new Request(
    `https://utilora.internal/currency/${encodeURIComponent(key)}`,
  );
  if (cache) {
    const hit = await cache.match(cacheRequest);
    if (hit) {
      const payload = (await hit.json()) as RatesPayload;
      if (Date.now() - Date.parse(payload.fetchedAt) < CACHE_TTL_MS) {
        memoryCache.set(key, payload);
        return { ...payload, cached: true };
      }
    }
  }
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: signal ?? AbortSignal.timeout(7000),
  });
  if (!response.ok)
    throw new Error(
      `The exchange-rate provider returned HTTP ${response.status}. Try again later or supply rates explicitly.`,
    );
  const json = (await response.json()) as {
    base?: string;
    date?: string;
    rates?: Record<string, number>;
  };
  if (!json.rates || !json.base || !json.date)
    throw new Error(
      "The exchange-rate provider returned an unexpected response.",
    );
  const payload: RatesPayload = {
    base: json.base,
    date: json.date,
    rates: json.rates,
    provider: "Frankfurter (European Central Bank reference rates)",
    fetchedAt: new Date().toISOString(),
    cached: false,
  };
  memoryCache.set(key, payload);
  if (cache) {
    await cache.put(
      cacheRequest,
      new Response(JSON.stringify(payload), {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": `max-age=${Math.floor(CACHE_TTL_MS / 1000)}`,
        },
      }),
    );
  }
  return payload;
}

export async function currencyConversion(input: {
  value: number | string;
  from: string;
  to: string;
  context: Record<string, unknown>;
  format: ConversionFormatOptions;
  signal?: AbortSignal;
}): Promise<ConversionResult> {
  const amount =
    typeof input.value === "number"
      ? input.value
      : Number(String(input.value).trim());
  if (!Number.isFinite(amount))
    throw new Error("Amount must be a finite number.");
  const from = input.from.trim().toUpperCase();
  const targets = input.to
    .split(/[,;]/)
    .map((code) => code.trim().toUpperCase())
    .filter(Boolean);
  if (
    !/^[A-Z]{3}$/.test(from) ||
    targets.some((code) => !/^[A-Z]{3}$/.test(code))
  )
    throw new Error(
      "Currency codes must be three letters, such as USD or EUR.",
    );
  const manual = parseManualRates(input.context.rates);
  const date =
    typeof input.context.date === "string" && input.context.date.trim()
      ? input.context.date.trim()
      : undefined;
  let payload: RatesPayload;
  if (manual) {
    const timestamp =
      typeof input.context.rateTimestamp === "string"
        ? input.context.rateTimestamp
        : null;
    const provider =
      typeof input.context.rateProvider === "string"
        ? input.context.rateProvider
        : null;
    if (!timestamp || !provider)
      throw new Error(
        "Manually supplied rates must include rateTimestamp and rateProvider so they cannot be mistaken for live rates.",
      );
    payload = {
      base: from,
      date: date ?? timestamp.slice(0, 10),
      rates: manual,
      provider,
      fetchedAt: timestamp,
      cached: false,
    };
  } else {
    payload = await fetchRates(from, date, input.signal);
  }
  const results = targets.map((target) => {
    if (target === from) return { target, rate: 1, converted: amount };
    const rate = payload.rates[target];
    if (rate === undefined)
      throw new Error(
        `${target} is not available from ${payload.provider} for ${payload.date}.`,
      );
    return { target, rate, converted: amount * rate };
  });
  const display = results
    .map(
      (item) =>
        `${formatConverted(amount, input.format)} ${from} = ${formatConverted(item.converted, input.format)} ${item.target}`,
    )
    .join("; ");
  return makeResult({
    value: results.length === 1 ? results[0]!.converted : display,
    display,
    unit: targets.join(", "),
    formula: "converted amount = amount × exchange rate",
    steps: [
      `Provider: ${payload.provider}.`,
      `Rate date: ${payload.date}; retrieved ${payload.fetchedAt}${payload.cached ? " (cached)" : ""}.`,
      ...results.map(
        (item) =>
          `${item.target}: ${amount} × ${item.rate} = ${item.converted}.`,
      ),
    ],
    assumptions: [
      "Rates are indicative reference rates, not a transaction quote. Banks and card networks add spreads and fees.",
      manual
        ? "This result uses rates supplied with the request, not a live market feed."
        : "Frankfurter publishes European Central Bank reference rates; it is not a trading feed.",
    ],
    warnings: [
      date
        ? `Historical rate request for ${date}.`
        : "Live rates are network-dependent and may be stale or unavailable.",
    ],
  });
}
