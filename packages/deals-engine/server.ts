// Fetching and source adapters. Never imported by browser code.
export * from "./safe-fetch.ts";
export { adapters } from "./adapters/index.ts";
export { CHEAPSHARK_STORES } from "./adapters/cheapshark.ts";
export { parseRows, rowToOffer } from "./adapters/feed.ts";
export { NETWORKS, SOURCES, type SourceSeed } from "./sources.ts";
