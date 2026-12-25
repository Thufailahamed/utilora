import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import pageCache from "./workers/page-cache";

export default defineCloudflareConfig({
  incrementalCache: pageCache,
  // Lets the router answer prebuilt pages itself.
  enableCacheInterception: true,
});
