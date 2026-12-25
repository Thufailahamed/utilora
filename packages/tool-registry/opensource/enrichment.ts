import { z } from "../zod-setup.ts";
import { guide } from "./guides.ts";
import { growth, type Repo } from "./model.ts";
const evidence = z.object({
  name: z.string(),
  sha: z.string(),
  version: z.number().int(),
  documents: z.array(
    z.object({ url: z.string(), hash: z.string().regex(/^[a-f0-9]{64}$/) }),
  ),
  steps: z.array(
    z.object({ step: z.number().int().positive(), source: z.string() }),
  ),
  tested: z.literal(false),
});
const draft = z
  .object({
    summary: z.string().min(20).max(1200),
    assessment: z.string().max(1200),
    sources: z.array(z.string()).min(1).max(12),
    costMicros: z.literal(0),
  })
  .strict();
type Evidence = z.infer<typeof evidence>;
type Draft = z.infer<typeof draft>;
type SourceFacts = { summary: string; assessment: string; sources: string[] };
export type Provider = {
  version: string;
  analyze: (facts: SourceFacts) => Promise<unknown>;
};
const editorial: Provider = {
  version: "editorial-1",
  async analyze(facts) {
    return { ...facts, costMicros: 0 };
  },
};
export type Review = {
  id: number;
  revision: string;
  status: "quality_review";
  draft: Draft;
};
// The adapter receives only curated facts and public provenance. No README text,
// credentials, storage handles or actions are available through this interface.
export async function prepareReview(
  r: Repo,
  raw: unknown,
  prior?: Review,
  provider: Provider = editorial,
): Promise<Review> {
  const g = guide(r),
    proof: Evidence = evidence.parse(raw);
  if (
    !g ||
    proof.sha !== g.sha ||
    proof.name !== r.name ||
    proof.version !== g.version ||
    proof.steps.length !== g.steps.length ||
    !proof.steps.every(
      (s, i) => s.step === i + 1 && g.sources.includes(s.source),
    ) ||
    proof.documents.length !== g.sources.length ||
    !proof.documents.every((d, i) => g.sources[i] === d.url)
  )
    throw Error("Missing or stale evidence");
  const bytes = new TextEncoder().encode(
    JSON.stringify([r.id, g, proof.documents, provider.version]),
  );
  const revision = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
  const cached = prior?.id === r.id && prior.revision === revision;
  const result = draft.parse(
    cached
      ? prior.draft
      : await provider.analyze({
          summary: g.summary,
          assessment: g.assessment,
          sources: [...g.sources],
        }),
  );
  if (!result.sources.every((url) => g.sources.includes(url)))
    throw Error("Unrecognized citation");
  return { id: r.id, revision, status: "quality_review", draft: result };
}
export function reviewQueue(rows: Repo[], limit = 20) {
  const priority = (r: Repo) =>
    (growth(r, 7)?.score ?? 0) * 100 + Math.log1p(r.stars);
  return rows
    .filter((r) => !r.archived && !r.fork)
    .sort((a, b) => priority(b) - priority(a))
    .slice(0, Math.min(100, Math.max(0, limit)));
}
