// Entry of the deployed website Worker: answers home library files itself and
// tells Cloudflare's cache which answers of the app it may keep.
import app from "../.open-next/worker.js";
import { answer } from "../lib/edge-cache.ts";

export * from "../.open-next/worker.js";

export default {
  fetch: (request, env, ctx) =>
    answer(request, env, (r) => app.fetch(r, env, ctx)),
};
