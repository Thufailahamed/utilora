import {
  prepareReview,
  reviewQueue,
} from "../packages/tool-registry/opensource/enrichment.ts";
import { repos, guide } from "../packages/tool-registry/opensource/index.ts";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const file = process.argv[2];
if (!file) throw Error("Pass a private review cache path");
const previous = existsSync(file)
  ? JSON.parse(readFileSync(file, "utf8"))
  : { reviews: [] };
const proofs = JSON.parse(
  readFileSync("docs/opensource-guide-evidence.json", "utf8"),
);
const reviews = [];
for (const r of reviewQueue(repos.filter(guide), 100)) {
  reviews.push(
    await prepareReview(
      r,
      proofs.find((p) => p.name === r.name),
      previous.reviews.find((p) => p.id === r.id),
    ),
  );
}
const pending = reviewQueue(repos.filter((r) => !guide(r))).map((r) => ({
  id: r.id,
  name: r.name,
  reason: "Needs source review",
}));
writeFileSync(file, JSON.stringify({ reviews, pending }, null, 2) + "\n", {
  mode: 0o600,
});
console.log(
  reviews.length,
  "structured reviews",
  pending.length,
  "source candidates",
  reviews.reduce((s, r) => s + r.draft.costMicros, 0),
  "cost micros",
);
