import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app, type Bindings } from "./index";
let db: DatabaseSync;
let env: Bindings;
const operator = "local-test-operator";
function request(path: string, body?: unknown, token?: string) {
  return app.request(
    path,
    {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    env,
  );
}
function d1(db: DatabaseSync) {
  const prepare = (sql: string) => {
    const stmt = db.prepare(sql);
    const bind = (...values: (string | number | null)[]) => ({
      async first() {
        return stmt.get(...values) ?? null;
      },
      async run() {
        const result = stmt.run(...values);
        return { meta: { changes: Number(result.changes) } };
      },
      async all() {
        return { results: stmt.all(...values) };
      },
      async raw() {
        return stmt.all(...values).map((row) => Object.values(row));
      },
      bind,
    });
    return bind();
  };
  return {
    prepare,
    async batch(statements: { run(): Promise<unknown> }[]) {
      db.exec("BEGIN");
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.run());
        db.exec("COMMIT");
        return results;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  } as unknown as D1Database;
}
async function account(dailyLimit = 2) {
  const id = randomUUID();
  expect(
    (
      await request(
        "/api/v1/admin/accounts",
        { id, dailyLimit, monthlyLimit: 20, minuteLimit: 20, credits: 20 },
        operator,
      )
    ).status,
  ).toBe(201);
  const r = await request(
    "/api/v1/admin/api-keys",
    { accountId: id, name: "test", expiresAt: null },
    operator,
  );
  expect(r.status).toBe(201);
  return (await r.json()) as { id: string; token: string };
}
beforeEach(() => {
  db = new DatabaseSync(":memory:");
  for (const f of [
    "0001_foundation.sql",
    "0002_accounting.sql",
    "0003_idempotency.sql",
    "0004_key_lifecycle.sql",
    "0005_processing.sql",
    "0006_monetization.sql",
    "0007_template_acquisition.sql",
    "0008_opensource.sql",
    "0009_discover.sql",
    "0010_play.sql",
  ])
    db.exec(
      readFileSync(new URL(`./migrations/${f}`, import.meta.url), "utf8"),
    );
  env = { DB: d1(db), ADMIN_ACCESS_TOKEN: operator };
});
afterEach(() => db.close());
describe("Discover", () => {
  it("supports bounded search, site retrieval and comparison", async () => {
    const base = "/api/v1/discover";
    const search = await request(base + "?q=learning%20English&limit=1");
    expect(await search.json()).toMatchObject({ items: [expect.any(Object)] });
    expect((await request(base + "?limit=500")).status).toBe(400);
    expect((await request(base + "/site/missing")).status).toBe(404);
    expect(
      (await request(base + "/compare", { slugs: ["the-aviator", "photopea"] }))
        .status,
    ).toBe(200);
    expect(
      (
        await request(base + "/compare", {
          slugs: ["the-aviator", "the-aviator"],
        })
      ).status,
    ).toBe(400);
  });
  it("moderates submissions and ranks recorded actions", async () => {
    env.PUBLIC_RATE_LIMIT = { limit: async () => ({ success: true }) };
    const base = "/api/v1/discover";
    const data = {
      url: "https://example.org/",
      type: "suggestion",
      note: "Review this site",
    };
    expect(
      (await request(base + "/submit", { ...data, url: "https://127.0.0.1" }))
        .status,
    ).toBe(400);
    const result = await request(base + "/submit", data);
    expect(result.status).toBe(202);
    expect((await request(base + "/submit", data)).status).toBe(409);
    const { id } = await result.json<{ id: string }>();
    const review = { kind: "request", id, status: "accepted" };
    expect((await request("/api/v1/admin/discover", review)).status).toBe(401);
    expect(
      (await request("/api/v1/admin/discover", review, operator)).status,
    ).toBe(200);
    expect(
      (
        await request(base + "/engagement", {
          slug: "photopea",
          action: "save",
        })
      ).status,
    ).toBe(200);
    expect(await (await request(base + "/trending?days=1")).json()).toEqual([
      { slug: "photopea", score: 2 },
    ]);
  });
});
describe("API authorization and quotas", () => {
  it("publishes health and discovery", async () => {
    expect((await request("/health")).status).toBe(200);
    expect(await (await request("/api/v1/tools")).json()).toHaveLength(843);
  });
  it("rejects unauthenticated execution and operator access", async () => {
    expect(
      (
        await request("/api/v1/tools/percentage_calculator/execute", {
          mode: "of",
          a: 20,
          b: 150,
        })
      ).status,
    ).toBe(401);
    expect((await request("/api/v1/admin/feedback")).status).toBe(401);
  });
  it("validates inputs and scopes execution records to the caller", async () => {
    const a = await account(),
      b = await account();
    expect(
      (
        await request(
          "/api/v1/tools/percentage_calculator/execute",
          { a: 20 },
          a.token,
        )
      ).status,
    ).toBe(400);
    const response = await request(
      "/api/v1/tools/percentage_calculator/execute",
      { mode: "of", a: 20, b: 150 },
      a.token,
    );
    expect(response.status).toBe(200);
    const result = (await response.json()) as { id: string; output: unknown };
    expect(result.output).toEqual({ value: 30 });
    expect(
      (await request(`/api/v1/executions/${result.id}`, undefined, a.token))
        .status,
    ).toBe(200);
    expect(
      (await request(`/api/v1/executions/${result.id}`, undefined, b.token))
        .status,
    ).toBe(404);
  });
  it("enforces quota and revocation", async () => {
    const a = await account(1);
    const body = { mode: "of", a: 20, b: 150 };
    expect(
      (
        await request(
          "/api/v1/tools/percentage_calculator/execute",
          body,
          a.token,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await request(
          "/api/v1/tools/percentage_calculator/execute",
          body,
          a.token,
        )
      ).status,
    ).toBe(429);
    expect(
      (await request(`/api/v1/admin/api-keys/${a.id}/revoke`, {}, operator))
        .status,
    ).toBe(200);
    expect((await request("/api/v1/usage", undefined, a.token)).status).toBe(
      401,
    );
  });
});
it("enforces scoped access, returns metadata, and rotates API keys", async () => {
  const id = randomUUID();
  expect(
    (
      await request(
        "/api/v1/admin/accounts",
        { id, dailyLimit: 3, monthlyLimit: 10, minuteLimit: 5, credits: 5 },
        operator,
      )
    ).status,
  ).toBe(201);
  const created = await request(
    "/api/v1/admin/api-keys",
    {
      accountId: id,
      name: "execute only",
      expiresAt: null,
      scopes: ["tools:execute"],
    },
    operator,
  );
  const a = (await created.json()) as { id: string; token: string };
  expect((await request("/api/v1/usage", undefined, a.token)).status).toBe(403);
  expect(
    (await request("/api/v1/auth/status", undefined, a.token)).status,
  ).toBe(200);
  const list = (await (
    await request("/api/v1/admin/api-keys", undefined, operator)
  ).json()) as Array<Record<string, unknown>>;
  expect(list[0]).toMatchObject({ id: a.id, name: "execute only" });
  expect(list[0]).not.toHaveProperty("digest");
  expect(list[0]).not.toHaveProperty("token");
  const rotated = await request(
    `/api/v1/admin/api-keys/${a.id}/rotate`,
    {},
    operator,
  );
  expect(rotated.status).toBe(201);
  const next = (await rotated.json()) as { token: string };
  expect(
    (await request("/api/v1/auth/status", undefined, a.token)).status,
  ).toBe(401);
  expect(
    (await request("/api/v1/auth/status", undefined, next.token)).status,
  ).toBe(200);
}, 30000);
it("limits public requests at the edge binding", async () => {
  env.PUBLIC_RATE_LIMIT = {
    async limit() {
      return { success: false };
    },
  };
  expect((await request("/api/v1/tools")).status).toBe(429);
});

describe("Phase 2 remote file uploads and processing jobs", () => {
  function fakeR2() {
    const store = new Map<
      string,
      { bytes: Uint8Array; contentType?: string }
    >();
    return {
      store,
      bucket: {
        async put(
          key: string,
          value: Uint8Array | ArrayBuffer | string,
          options?: { httpMetadata?: { contentType?: string } },
        ) {
          const bytes =
            typeof value === "string"
              ? new TextEncoder().encode(value)
              : value instanceof Uint8Array
                ? value
                : new Uint8Array(value);
          store.set(key, {
            bytes,
            contentType: options?.httpMetadata?.contentType,
          });
        },
        async get(key: string) {
          const entry = store.get(key);
          if (!entry) return null;
          return {
            async arrayBuffer() {
              return entry.bytes.buffer.slice(
                entry.bytes.byteOffset,
                entry.bytes.byteOffset + entry.bytes.byteLength,
              );
            },
            async json() {
              return JSON.parse(new TextDecoder().decode(entry.bytes));
            },
          };
        },
        async delete(key: string) {
          store.delete(key);
        },
      },
    };
  }

  function rawRequest(
    path: string,
    init: {
      method?: string;
      body?: BodyInit | Uint8Array;
      headers?: Record<string, string>;
    },
    token?: string,
  ) {
    return app.request(
      path,
      {
        method: init.method ?? "POST",
        headers: {
          ...(init.headers ?? {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: init.body as BodyInit | undefined,
      },
      env,
    );
  }

  it("uploads owned files, enforces signatures/scopes, and executes structured file references", async () => {
    const { encodePng } = await import("../../packages/image-engine/index.ts");
    const data = new Uint8ClampedArray(2 * 2 * 4).fill(255);
    const png = encodePng({ width: 2, height: 2, data });
    const r2 = fakeR2();
    env.FILES = r2.bucket as unknown as R2Bucket;
    const a = await account(5);
    const b = await account(5);

    // Storage boundary without R2.
    const previous = env.FILES;
    env.FILES = undefined;
    expect(
      (
        await rawRequest(
          "/api/v1/files?name=a.png",
          {
            body: png,
            headers: { "Content-Type": "image/png" },
          },
          a.token,
        )
      ).status,
    ).toBe(503);
    env.FILES = previous;

    // Unauthorized upload.
    expect(
      (
        await rawRequest("/api/v1/files?name=a.png", {
          body: png,
          headers: { "Content-Type": "image/png" },
        })
      ).status,
    ).toBe(401);

    // Signature mismatch and unsupported format.
    expect(
      (
        await rawRequest(
          "/api/v1/files?name=a.pdf",
          {
            body: png,
            headers: { "Content-Type": "application/pdf" },
          },
          a.token,
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await rawRequest(
          "/api/v1/files?name=a.bin",
          {
            body: new Uint8Array([0, 1, 2, 255, 7, 8, 9]),
            headers: { "Content-Type": "application/octet-stream" },
          },
          a.token,
        )
      ).status,
    ).toBe(415);

    const upload = await rawRequest(
      "/api/v1/files?name=photo.png",
      {
        body: png,
        headers: { "Content-Type": "image/png" },
      },
      a.token,
    );
    expect(upload.status).toBe(201);
    const uploaded = (await upload.json()) as {
      fileId: string;
      name: string;
      mime: string;
      format: string;
      size: number;
    };
    expect(uploaded).toMatchObject({
      name: "photo.png",
      mime: "image/png",
      format: "png",
      size: png.length,
    });

    // Ownership isolation.
    expect(
      (await request(`/api/v1/files/${uploaded.fileId}`, undefined, b.token))
        .status,
    ).toBe(404);
    const download = await request(
      `/api/v1/files/${uploaded.fileId}`,
      undefined,
      a.token,
    );
    expect(download.status).toBe(200);
    expect(download.headers.get("content-type")).toBe("image/png");
    expect(new Uint8Array(await download.arrayBuffer())).toEqual(png);

    // Execute a file-processing tool with a structured file reference.
    const executed = await request(
      "/api/v1/tools/image_resizer/execute",
      {
        fileId: uploaded.fileId,
        width: 3,
        height: 3,
        scale: 0,
        fit: "stretch",
      },
      a.token,
    );
    expect(executed.status).toBe(200);
    const result = (await executed.json()) as {
      state: string;
      output: { fileId: string; width: number; height: number; format: string };
    };
    expect(result.state).toBe("completed");
    expect(result.output).toMatchObject({ width: 3, height: 3, format: "png" });
    expect(typeof result.output.fileId).toBe("string");
    const outputDownload = await request(
      `/api/v1/files/${result.output.fileId}`,
      undefined,
      a.token,
    );
    expect(outputDownload.status).toBe(200);
    expect(outputDownload.headers.get("content-type")).toBe("image/png");

    // Delete is owner-scoped.
    expect(
      (
        await request(
          `/api/v1/files/${uploaded.fileId}`,
          { method: "DELETE" } as never,
          b.token,
        )
      ).status,
    ).toBe(404);
    const deleted = await rawRequest(
      `/api/v1/files/${uploaded.fileId}`,
      { method: "DELETE" },
      a.token,
    );
    expect(deleted.status).toBe(200);
    expect(
      (await request(`/api/v1/files/${uploaded.fileId}`, undefined, a.token))
        .status,
    ).toBe(404);
  });

  it("runs owned remote jobs with scopes, idempotency and expiring result references", async () => {
    const { encodePng } = await import("../../packages/image-engine/index.ts");
    const data = new Uint8ClampedArray(2 * 2 * 4).fill(200);
    const png = encodePng({ width: 2, height: 2, data });
    const r2 = fakeR2();
    env.FILES = r2.bucket as unknown as R2Bucket;
    const a = await account(10);
    const b = await account(10);
    const upload = await rawRequest(
      "/api/v1/files?name=src.png",
      {
        body: png,
        headers: { "Content-Type": "image/png" },
      },
      a.token,
    );
    const { fileId } = (await upload.json()) as { fileId: string };

    // A key with only tools:execute cannot create jobs.
    const limitedAccount = randomUUID();
    await request(
      "/api/v1/admin/accounts",
      {
        id: limitedAccount,
        dailyLimit: 5,
        monthlyLimit: 10,
        minuteLimit: 5,
        credits: 5,
      },
      operator,
    );
    const limitedKey = (await (
      await request(
        "/api/v1/admin/api-keys",
        {
          accountId: limitedAccount,
          name: "limited",
          expiresAt: null,
          scopes: ["tools:execute"],
        },
        operator,
      )
    ).json()) as { token: string };
    expect(
      (
        await request(
          "/api/v1/jobs",
          {
            toolId: "image_resizer",
            input: { fileId, width: 2, height: 2, scale: 0, fit: "stretch" },
          },
          limitedKey.token,
        )
      ).status,
    ).toBe(403);

    const created = await app.request(
      "/api/v1/jobs",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${a.token}`,
          "Idempotency-Key": "job-key-1",
        },
        body: JSON.stringify({
          toolId: "image_resizer",
          input: { fileId, width: 4, height: 4, scale: 0, fit: "stretch" },
        }),
      },
      env,
    );
    expect(created.status).toBe(202);
    const createdBody = (await created.json()) as {
      job: { id: string; state: string; resultAvailable: boolean };
    };
    expect(createdBody.job.state).toBe("completed");
    expect(createdBody.job.resultAvailable).toBe(true);

    // Duplicate idempotency key is rejected with the existing job.
    const duplicate = await app.request(
      "/api/v1/jobs",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${a.token}`,
          "Idempotency-Key": "job-key-1",
        },
        body: JSON.stringify({
          toolId: "image_resizer",
          input: { fileId, width: 4, height: 4, scale: 0, fit: "stretch" },
        }),
      },
      env,
    );
    expect(duplicate.status).toBe(409);

    // Cross-account visibility and result ownership.
    const jobId = createdBody.job.id;
    expect(
      (await request(`/api/v1/jobs/${jobId}`, undefined, a.token)).status,
    ).toBe(200);
    expect(
      (await request(`/api/v1/jobs/${jobId}`, undefined, b.token)).status,
    ).toBe(404);
    expect(
      (await request(`/api/v1/jobs/${jobId}/result`, undefined, a.token))
        .status,
    ).toBe(200);
    const jobResult = await request(
      `/api/v1/jobs/${jobId}/result`,
      undefined,
      a.token,
    );
    const resultBody = (await jobResult.json()) as {
      output: { fileId: string; width: number; height: number };
    };
    expect(resultBody.output).toMatchObject({ width: 4, height: 4 });
    expect(
      (
        await request(
          `/api/v1/files/${resultBody.output.fileId}`,
          undefined,
          a.token,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await request(
          `/api/v1/files/${resultBody.output.fileId}`,
          undefined,
          b.token,
        )
      ).status,
    ).toBe(404);

    // A job cannot read another account's uploaded file.
    const crossJob = await request(
      "/api/v1/jobs",
      {
        toolId: "image_resizer",
        input: { fileId, width: 4, height: 4, scale: 0, fit: "stretch" },
      },
      b.token,
    );
    expect(crossJob.status).toBe(202);
    const crossBody = (await crossJob.json()) as {
      job: { state: string; error: { code: string } | null };
    };
    expect(crossBody.job.state).toBe("failed");
    expect(crossBody.job.error?.code).toBe("FILE_UNAVAILABLE");

    // Finished jobs cannot be cancelled.
    expect(
      (await request(`/api/v1/jobs/${jobId}/cancel`, {}, a.token)).status,
    ).toBe(409);

    // Admin processing summary returns real aggregate data.
    const processing = await request(
      "/api/v1/admin/processing",
      undefined,
      operator,
    );
    expect(processing.status).toBe(200);
    const summary = (await processing.json()) as {
      storageConfigured: boolean;
      files: { active: number };
      jobs: { state: string; count: number }[];
    };
    expect(summary.storageConfigured).toBe(true);
    expect(summary.files.active).toBeGreaterThan(0);
    expect(summary.jobs.some((job) => job.state === "completed")).toBe(true);
  });

  it("enforces feature flags on jobs and refunds failed job reservations", async () => {
    const { encodePng } = await import("../../packages/image-engine/index.ts");
    const png = encodePng({
      width: 2,
      height: 2,
      data: new Uint8ClampedArray(2 * 2 * 4).fill(180),
    });
    env.FILES = fakeR2().bucket as unknown as R2Bucket;
    const owner = await account(10);
    const upload = await rawRequest(
      "/api/v1/files?name=owner.png",
      { body: png, headers: { "Content-Type": "image/png" } },
      owner.token,
    );
    const { fileId } = (await upload.json()) as { fileId: string };

    const limitedId = randomUUID();
    expect(
      (
        await request(
          "/api/v1/admin/accounts",
          {
            id: limitedId,
            dailyLimit: 5,
            monthlyLimit: 10,
            minuteLimit: 5,
            credits: 1,
          },
          operator,
        )
      ).status,
    ).toBe(201);
    const limited = (await (
      await request(
        "/api/v1/admin/api-keys",
        { accountId: limitedId, name: "jobs", expiresAt: null },
        operator,
      )
    ).json()) as { token: string };

    // Disabling a tool blocks the job path as well as synchronous execution.
    expect(
      (
        await request(
          "/api/v1/admin/feature-flags/tool_percentage_calculator",
          { enabled: false },
          operator,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await request(
          "/api/v1/jobs",
          {
            toolId: "percentage_calculator",
            input: { mode: "of", a: 20, b: 150 },
          },
          limited.token,
        )
      ).status,
    ).toBe(503);
    expect(
      (
        await request(
          "/api/v1/admin/feature-flags/tool_percentage_calculator",
          { enabled: true },
          operator,
        )
      ).status,
    ).toBe(200);

    // Invalid job input is rejected before reserving credit or creating a job.
    expect(
      (
        await request(
          "/api/v1/jobs",
          { toolId: "percentage_calculator", input: { mode: "of", a: 20 } },
          limited.token,
        )
      ).status,
    ).toBe(400);

    // A job that fails during execution refunds its reserved credit.
    const failedJob = await request(
      "/api/v1/jobs",
      {
        toolId: "image_resizer",
        input: { fileId, width: 4, height: 4, scale: 0, fit: "stretch" },
      },
      limited.token,
    );
    expect(failedJob.status).toBe(202);
    expect(
      ((await failedJob.json()) as { job: { state: string } }).job.state,
    ).toBe("failed");
    expect(
      (
        await request(
          "/api/v1/tools/percentage_calculator/execute",
          { mode: "of", a: 20, b: 150 },
          limited.token,
        )
      ).status,
    ).toBe(200);
  });
});

describe("Phase 13 monetization API", () => {
  async function configureMonetization() {
    expect(
      (
        await request(
          "/api/v1/admin/monetization/settings/privacy",
          {
            cmpProvider: "external",
            cmpScriptUrl: "https://cmp.example.test/cmp.js",
            requireCertifiedCmp: true,
            cloudflareWebAnalyticsToken: "cf_token_12345",
            firstPartyAnalytics: true,
          },
          operator,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await request(
          "/api/v1/admin/monetization/providers/adsense",
          {
            enabled: true,
            status: "approved",
            publisherId: "ca-pub-1234567890123456",
          },
          operator,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await request(
          "/api/v1/admin/monetization/units/homepage_between_sections",
          {
            slotId: "1234567890",
            layoutKey: null,
            responsive: true,
            enabled: true,
            providerId: "adsense",
            reservedHeightDesktop: 302,
            reservedHeightMobile: 260,
          },
          operator,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await request(
          "/api/v1/admin/monetization/settings",
          { enabled: true },
          operator,
        )
      ).status,
    ).toBe(200);
  }

  it("stays unconfigured by default and protects admin monetization routes", async () => {
    const publicConfig = await request("/api/v1/monetization/config");
    expect(publicConfig.status).toBe(200);
    expect(await publicConfig.json()).toMatchObject({
      configured: false,
      config: null,
      region: "global",
    });
    expect(await (await request("/api/v1/config")).json()).toMatchObject({
      adsEnabled: false,
      monetizationConfigured: false,
    });
    expect((await request("/api/v1/admin/monetization/overview")).status).toBe(
      401,
    );
    expect(
      (
        await request("/api/v1/admin/monetization/page-rules", {
          pattern: "/promo/*",
        })
      ).status,
    ).toBe(401);
  });

  it("configures provider, unit, privacy and master switch with audit history", async () => {
    await configureMonetization();
    const regionResponse = await app.request(
      "/api/v1/monetization/config",
      { headers: { "CF-IPCountry": "DE" } },
      env,
    );
    const regionBody = (await regionResponse.json()) as {
      configured: boolean;
      region: string;
      config: {
        enabled: boolean;
        provider: { enabled: boolean; publisherId: string };
        units: Record<string, { slotId: string }>;
        privacy: { cmpProvider: string; cmpScriptUrl: string };
        analytics: { firstPartyEnabled: boolean };
      };
    };
    expect(regionBody.configured).toBe(true);
    expect(regionBody.region).toBe("eea");
    expect(regionBody.config.enabled).toBe(true);
    expect(regionBody.config.provider.publisherId).toBe(
      "ca-pub-1234567890123456",
    );
    expect(regionBody.config.units.homepage_between_sections?.slotId).toBe(
      "1234567890",
    );
    expect(regionBody.config.privacy.cmpProvider).toBe("external");
    expect(regionBody.config.analytics.firstPartyEnabled).toBe(true);
    expect(await (await request("/api/v1/config")).json()).toMatchObject({
      adsEnabled: true,
      monetizationConfigured: true,
      adsProvider: "adsense",
    });
    const history = (await (
      await request("/api/v1/admin/monetization/history", undefined, operator)
    ).json()) as { history: { action: string }[] };
    expect(history.history.map((row) => row.action)).toEqual(
      expect.arrayContaining([
        "settings.enabled",
        "provider.update",
        "unit.update",
        "settings.privacy",
      ]),
    );
    const auditRows = db
      .prepare(
        "SELECT action FROM audit_log WHERE action LIKE 'monetization.%'",
      )
      .all() as { action: string }[];
    expect(auditRows.length).toBeGreaterThanOrEqual(4);
  });

  it("validates mutations and stores placements, page/category/device rules and experiments", async () => {
    expect(
      (
        await request(
          "/api/v1/admin/monetization/providers/adsense",
          { enabled: true, status: "approved", publisherId: "bad" },
          operator,
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await request(
          "/api/v1/admin/monetization/providers/direct",
          { enabled: true, status: "approved" },
          operator,
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await request(
          "/api/v1/admin/monetization/page-rules",
          { pattern: "no-leading-slash" },
          operator,
        )
      ).status,
    ).toBe(400);

    expect(
      (
        await request(
          "/api/v1/admin/monetization/placements/mobile_anchor",
          {
            enabled: true,
            desktopEnabled: false,
            tabletEnabled: true,
            mobileEnabled: true,
            minViewportWidth: 0,
            minContentLength: 0,
            maxPerPage: 1,
          },
          operator,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await request(
          "/api/v1/admin/monetization/page-rules",
          { pattern: "/promo/*", reason: "Campaign" },
          operator,
        )
      ).status,
    ).toBe(200);
    const rules = (await (
      await request(
        "/api/v1/admin/monetization/page-rules",
        undefined,
        operator,
      )
    ).json()) as { rules: { id: string; pattern: string }[] };
    const customRule = rules.rules.find((rule) => rule.pattern === "/promo/*");
    expect(customRule).toBeTruthy();
    expect(
      (
        await request(
          `/api/v1/admin/monetization/page-rules/${customRule!.id}/delete`,
          {},
          operator,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await request(
          "/api/v1/admin/monetization/category-rules/calculators",
          {
            enabled: true,
            maxPlacements: 2,
            allowedPlacements: ["tool_below_result", "tool_desktop_sidebar"],
          },
          operator,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await request(
          "/api/v1/admin/monetization/device-rules/mobile",
          {
            enabled: true,
            anchorEnabled: false,
            sidebarEnabled: false,
            maxPlacements: 2,
          },
          operator,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await request(
          "/api/v1/admin/monetization/device-rules/mobile",
          {
            enabled: true,
            anchorEnabled: true,
            sidebarEnabled: true,
            maxPlacements: 2,
          },
          operator,
        )
      ).status,
    ).toBe(400);
    const experiment = {
      name: "Anchor density",
      status: "running",
      placementId: "mobile_anchor",
      trafficPercent: 50,
      variants: [
        {
          id: "control",
          label: "Control",
          weight: 50,
          overrides: { enabled: true },
        },
        { id: "off", label: "Off", weight: 50, overrides: { enabled: false } },
      ],
      metrics: ["page_rpm", "tool_completion_rate"],
    };
    expect(
      (
        await request(
          "/api/v1/admin/monetization/experiments",
          { id: "anchor_test", ...experiment },
          operator,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await request(
          "/api/v1/admin/monetization/experiments/anchor_test/status",
          { status: "paused" },
          operator,
        )
      ).status,
    ).toBe(200);
    const experiments = (await (
      await request(
        "/api/v1/admin/monetization/experiments",
        undefined,
        operator,
      )
    ).json()) as { experiments: { id: string; status: string }[] };
    expect(experiments.experiments).toEqual([
      expect.objectContaining({ id: "anchor_test", status: "paused" }),
    ]);
    const publicConfig = (await (
      await request("/api/v1/monetization/config")
    ).json()) as {
      config: { placements: Record<string, { enabled: boolean }> };
    };
    expect(publicConfig.config.placements.mobile_anchor?.enabled).toBe(true);
  });

  it("collects first-party analytics aggregates and returns real admin performance", async () => {
    await configureMonetization();
    const events = [
      {
        type: "pageview",
        path: "/calculators/percentage",
        pageType: "calculator",
        categoryId: "calculators",
        device: "desktop",
        source: "google.com",
        experiments: [{ id: "anchor_test", variant: "control" }],
      },
      {
        type: "session_start",
        path: "/calculators/percentage",
        device: "desktop",
        source: "google.com",
      },
      {
        type: "tool_view",
        path: "/calculators/percentage",
        pageType: "calculator",
        categoryId: "calculators",
        toolId: "percentage_calculator",
      },
      {
        type: "tool_complete",
        path: "/calculators/percentage",
        pageType: "calculator",
        categoryId: "calculators",
        toolId: "percentage_calculator",
        device: "desktop",
      },
      {
        type: "ad_event",
        placementId: "tool_below_result",
        status: "requested",
        device: "desktop",
        experiments: [{ id: "anchor_test", variant: "control" }],
      },
      {
        type: "ad_event",
        placementId: "tool_below_result",
        status: "filled",
        device: "desktop",
        experiments: [{ id: "anchor_test", variant: "control" }],
      },
      {
        type: "consent_event",
        choice: "accepted_all",
      },
      {
        type: "web_vital",
        metric: "lcp",
        value: 2100,
        pageType: "calculator",
        device: "desktop",
      },
      {
        type: "web_vital",
        metric: "cls",
        value: 0.05,
        pageType: "calculator",
        device: "desktop",
      },
    ];
    const visitorId = "visitor_1234567890abcdef";
    const collect = await app.request(
      "/api/v1/analytics/collect",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "CF-IPCountry": "DE",
        },
        body: JSON.stringify({ events, visitorId, sessionStart: true }),
      },
      env,
    );
    expect(collect.status).toBe(202);
    expect(await collect.json()).toMatchObject({ accepted: events.length });

    // Simulate a prior-day visit for the same hashed identifier.
    const visitorHash = createHash("sha256")
      .update(`utilora-analytics:${visitorId}`)
      .digest("hex");
    db.prepare(
      "INSERT INTO analytics_visitors(day,visitor_hash,first_seen_at) VALUES(?,?,?)",
    ).run("2026-01-01", visitorHash, 1);
    expect(
      (
        await app.request(
          "/api/v1/analytics/collect",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              events: [{ type: "pageview", path: "/", pageType: "home" }],
              visitorId,
            }),
          },
          env,
        )
      ).status,
    ).toBe(202);

    const performance = (await (
      await request(
        "/api/v1/admin/monetization/performance?days=30",
        undefined,
        operator,
      )
    ).json()) as {
      hasData: boolean;
      totals: Record<string, number>;
      breakdowns: {
        byCategory: Record<string, number>;
        byCountry: Record<string, number>;
        byDevice: Record<string, number>;
        bySource: Record<string, number>;
        byAdStatus: Record<string, number>;
        byConsentChoice: Record<string, number>;
      };
      experimentMetrics: Record<string, Record<string, number>>;
      webVitals: { lcpMs: number | null; cls: number | null };
      adObservation: { observedFillRate: number | null };
    };
    expect(performance.hasData).toBe(true);
    expect(performance.totals.pageviews).toBe(2);
    expect(performance.totals.sessions).toBe(1);
    expect(performance.totals.uniqueVisitors).toBe(1);
    expect(performance.totals.returningVisitors).toBe(1);
    expect(performance.totals.toolViews).toBe(1);
    expect(performance.totals.toolCompletions).toBe(1);
    expect(performance.breakdowns.byCategory.calculators).toBe(1);
    expect(performance.breakdowns.byCountry.DE).toBe(1);
    expect(performance.breakdowns.byDevice.desktop).toBe(1);
    expect(performance.breakdowns.bySource["google.com"]).toBe(1);
    expect(performance.breakdowns.byAdStatus).toMatchObject({
      requested: 1,
      filled: 1,
    });
    expect(performance.breakdowns.byConsentChoice.accepted_all).toBe(1);
    expect(performance.adObservation.observedFillRate).toBe(1);
    expect(performance.webVitals.lcpMs).toBe(2100);
    expect(performance.webVitals.cls).toBeCloseTo(0.05);
    expect(performance.experimentMetrics["anchor_test:control"]).toMatchObject({
      pageview: 1,
      ad_event: 2,
    });
  });

  it("reports unavailable revenue without credentials and parses cached AdSense reports when configured", async () => {
    const unavailable = (await (
      await request(
        "/api/v1/admin/monetization/revenue?range=30d&dimension=date",
        undefined,
        operator,
      )
    ).json()) as {
      configured: boolean;
      classification: string;
      missing: string[];
    };
    expect(unavailable.configured).toBe(false);
    expect(unavailable.classification).toBe("unavailable");
    expect(unavailable.missing).toContain("ADSENSE_REFRESH_TOKEN");
    expect(unavailable.missing).toContain("ADSENSE_PUBLISHER_ID");

    env.ADSENSE_PUBLISHER_ID = "ca-pub-1234567890123456";
    env.ADSENSE_OAUTH_CLIENT_ID = "client-id";
    env.ADSENSE_OAUTH_CLIENT_SECRET = "client-secret";
    env.ADSENSE_REFRESH_TOKEN = "refresh-token";
    let fetchCalls = 0;
    vi.stubGlobal("fetch", async (url: string | URL | Request) => {
      fetchCalls += 1;
      const href = String(url);
      if (href.startsWith("https://oauth2.googleapis.com/token")) {
        return new Response(
          JSON.stringify({ access_token: "test-access-token" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (href.startsWith("https://adsense.googleapis.com/v2/")) {
        expect(href).toContain(
          "/accounts/pub-1234567890123456/reports:generate",
        );
        expect(href).toContain("metrics=ESTIMATED_EARNINGS");
        expect(href).toContain("dateRange=LAST_30_DAYS");
        return new Response(
          JSON.stringify({
            headers: [
              { name: "DATE", type: "DIMENSION" },
              {
                name: "ESTIMATED_EARNINGS",
                type: "METRIC_CURRENCY",
                currencyCode: "USD",
              },
              { name: "PAGE_VIEWS", type: "METRIC_TALLY" },
              { name: "IMPRESSIONS", type: "METRIC_TALLY" },
              { name: "AD_REQUESTS", type: "METRIC_TALLY" },
              { name: "MATCHED_AD_REQUESTS", type: "METRIC_TALLY" },
              { name: "CLICKS", type: "METRIC_TALLY" },
            ],
            rows: [
              {
                cells: [
                  { value: "2026-12-22" },
                  { value: "12.50" },
                  { value: "4000" },
                  { value: "5000" },
                  { value: "6200" },
                  { value: "4900" },
                  { value: "45" },
                ],
              },
            ],
            totals: {
              cells: [
                {},
                { value: "12.50" },
                { value: "4000" },
                { value: "5000" },
                { value: "6200" },
                { value: "4900" },
                { value: "45" },
              ],
            },
            startDate: { year: 2026, month: 12, day: 22 },
            endDate: { year: 2026, month: 12, day: 22 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      throw new Error(`Unexpected URL ${href}`);
    });
    try {
      const revenue = (await (
        await request(
          "/api/v1/admin/monetization/revenue?range=30d&dimension=date",
          undefined,
          operator,
        )
      ).json()) as {
        configured: boolean;
        ok: boolean;
        classification: string;
        cached: boolean;
        report: {
          currencyCode: string;
          metrics: {
            estimatedEarnings: number;
            pageRpm: number;
            fillRate: number;
          };
          rows: unknown[];
        };
      };
      expect(revenue.configured).toBe(true);
      expect(revenue.ok).toBe(true);
      expect(revenue.cached).toBe(false);
      expect(revenue.classification).toBe("provider-reported-estimated");
      expect(revenue.report.currencyCode).toBe("USD");
      expect(revenue.report.metrics.estimatedEarnings).toBe(12.5);
      expect(revenue.report.metrics.pageRpm).toBeCloseTo(3.125);
      expect(revenue.report.metrics.fillRate).toBeCloseTo(4900 / 6200);
      expect(revenue.report.rows).toHaveLength(1);
      expect(fetchCalls).toBe(2);

      const cached = (await (
        await request(
          "/api/v1/admin/monetization/revenue?range=30d&dimension=date",
          undefined,
          operator,
        )
      ).json()) as { cached: boolean };
      expect(cached.cached).toBe(true);
      expect(fetchCalls).toBe(2);
    } finally {
      vi.unstubAllGlobals();
      delete env.ADSENSE_PUBLISHER_ID;
      delete env.ADSENSE_OAUTH_CLIENT_ID;
      delete env.ADSENSE_OAUTH_CLIENT_SECRET;
      delete env.ADSENSE_REFRESH_TOKEN;
    }
  });
});
it("only exposes public template definitions and bounded discovery", async () => {
  const response = await request("/api/v1/templates/search", {
    query: "invoice",
  });
  const searchResults = (await response.json()) as { id: string }[];
  expect(searchResults.length).toBeGreaterThan(0);
  expect(searchResults.some((item) => item.id === "typst-invoice-pro")).toBe(
    true,
  );
  expect(
    (await request("/api/v1/templates/search", { query: "x".repeat(201) }))
      .status,
  ).toBe(400);
  expect((await request("/api/v1/templates/private-draft")).status).toBe(404);
  expect(
    await (await request("/api/v1/templates/typst-minimal-cv")).json(),
  ).toMatchObject({ project: { version: 1 } });
});
describe("template acquisition operator API", () => {
  it("requires operator auth for source and candidate controls", async () => {
    expect((await request("/api/v1/admin/templates/sources")).status).toBe(401);
    expect(
      (await request("/api/v1/admin/templates/sources/sync", {}, "wrong"))
        .status,
    ).toBe(401);
    expect(
      (
        await request(
          "/api/v1/admin/templates/candidates/cand-test/lifecycle",
          {},
          operator,
        )
      ).status,
    ).toBe(404);
  });
  it("syncs source registry, validates lifecycle transitions and records audit events", async () => {
    const sync = await request(
      "/api/v1/admin/templates/sources/sync",
      {},
      operator,
    );
    expect(sync.status).toBe(200);
    expect(await sync.json()).toMatchObject({ synced: 28, approved: 8 });
    const sources = (await (
      await request("/api/v1/admin/templates/sources", undefined, operator)
    ).json()) as unknown[];
    expect(sources).toHaveLength(28);
    const badSource = await request(
      "/api/v1/admin/templates/candidates",
      {
        id: "cand-test-one",
        sourceId: "missing-source",
        sourceUrl: "https://example.com/template",
        sourceFileUrl: "https://example.com/template.ott",
        title: "Test template",
        format: "ott",
        license: "CC-BY-4.0",
      },
      operator,
    );
    expect(badSource.status).toBe(409);
    const created = await request(
      "/api/v1/admin/templates/candidates",
      {
        id: "cand-test-one",
        sourceId: "libreoffice-extensions",
        sourceUrl:
          "https://extensions.libreoffice.org/en/extensions/show/example",
        sourceFileUrl:
          "https://extensions.libreoffice.org/assets/downloads/z/example.ott",
        title: "Test template",
        author: "Test Author",
        format: "ott",
        license: "CC-BY-4.0",
        licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
        lifecycle: "discovered",
        qualityScore: 80,
        licenseEvidence: { conflicts: [] },
        metadata: { category: "Career", subcategory: "Resume" },
      },
      operator,
    );
    expect(created.status).toBe(201);
    const invalid = await request(
      "/api/v1/admin/templates/candidates/cand-test-one/transition",
      { to: "published" },
      operator,
    );
    expect(invalid.status).toBe(409);
    for (const to of [
      "license_review",
      "approved_for_import",
      "downloaded",
      "converted",
      "quality_review",
      "approved_for_publication",
      "published",
    ]) {
      const response = await request(
        "/api/v1/admin/templates/candidates/cand-test-one/transition",
        { to, reason: `test ${to}` },
        operator,
      );
      expect(response.status).toBe(200);
    }
    const rows = (await (
      await request(
        "/api/v1/admin/templates/candidates?lifecycle=published",
        undefined,
        operator,
      )
    ).json()) as { total: number; rows: { id: string }[] };
    expect(rows.total).toBe(1);
    expect(rows.rows[0]?.id).toBe("cand-test-one");
    const events = db
      .prepare(
        "SELECT action FROM template_license_events WHERE candidate_id=? ORDER BY created_at",
      )
      .all("cand-test-one") as { action: string }[];
    expect(events.length).toBeGreaterThanOrEqual(8);
    expect(
      db
        .prepare(
          "SELECT COUNT(*) AS count FROM audit_log WHERE action LIKE 'template.%'",
        )
        .get() as { count: number },
    ).toMatchObject({ count: expect.any(Number) });
  });
  it("queues bounded import jobs, supports status updates and takedown storage cleanup", async () => {
    await request("/api/v1/admin/templates/sources/sync", {}, operator);
    await request(
      "/api/v1/admin/templates/candidates",
      {
        id: "cand-test-two",
        sourceId: "libreoffice-extensions",
        sourceUrl: "https://extensions.libreoffice.org/en/extensions/show/two",
        sourceFileUrl:
          "https://extensions.libreoffice.org/assets/downloads/z/two.ott",
        title: "Queue test template",
        author: "Test Author",
        format: "ott",
        license: "CC0-1.0",
        lifecycle: "approved_for_import",
        previewKey: "previews/cand-test-two.svg",
        sourceObjectKey: "sources/cand-test-two.ott",
        definitionKey: "definitions/cand-test-two.json",
      },
      operator,
    );
    const deleted: string[] = [];
    const sent: unknown[] = [];
    env.TEMPLATE_FILES = {
      async list() {
        return {
          objects: [
            { key: "sources/cand-test-two.ott", size: 1200 },
            { key: "previews/cand-test-two.svg", size: 800 },
          ],
          truncated: false,
        };
      },
      async delete(key: string | string[]) {
        for (const item of Array.isArray(key) ? key : [key]) deleted.push(item);
      },
    };
    env.TEMPLATE_IMPORT_QUEUE = {
      async send(message: unknown) {
        sent.push(message);
      },
    };
    const storage = (await (
      await request("/api/v1/admin/templates/storage", undefined, operator)
    ).json()) as {
      r2Configured: boolean;
      queueConfigured: boolean;
      storage: { objects: number; bytes: number };
    };
    expect(storage.r2Configured).toBe(true);
    expect(storage.storage.bytes).toBe(2000);
    const jobResponse = await request(
      "/api/v1/admin/templates/import-jobs",
      { candidateId: "cand-test-two" },
      operator,
    );
    expect(jobResponse.status).toBe(201);
    const job = (await jobResponse.json()) as { id: string; enqueued: boolean };
    expect(job.enqueued).toBe(true);
    expect(sent).toHaveLength(1);
    expect(
      (
        await request(
          `/api/v1/admin/templates/import-jobs/${job.id}/status`,
          { state: "converted" },
          operator,
        )
      ).status,
    ).toBe(409);
    expect(
      (
        await request(
          `/api/v1/admin/templates/import-jobs/${job.id}/status`,
          { state: "processing" },
          operator,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await request(
          `/api/v1/admin/templates/import-jobs/${job.id}/status`,
          { state: "converted" },
          operator,
        )
      ).status,
    ).toBe(200);
    const jobs = (await (
      await request(
        "/api/v1/admin/templates/import-jobs?state=converted",
        undefined,
        operator,
      )
    ).json()) as unknown[];
    expect(jobs).toHaveLength(1);
    const takedown = await request(
      "/api/v1/admin/templates/candidates/cand-test-two/takedown",
      { reason: "License clarification requested by rights holder" },
      operator,
    );
    expect(takedown.status).toBe(200);
    const body = (await takedown.json()) as {
      lifecycle: string;
      websiteRemovalRequiresBuild: boolean;
      deletedKeys: string[];
    };
    expect(body.lifecycle).toBe("takedown");
    expect(body.websiteRemovalRequiresBuild).toBe(true);
    expect(body.deletedKeys.sort()).toEqual([
      "definitions/cand-test-two.json",
      "previews/cand-test-two.svg",
      "sources/cand-test-two.ott",
    ]);
    expect(deleted.sort()).toEqual(body.deletedKeys.sort());
  });
  it("handles queue source checks and import dispatch safely", async () => {
    await request("/api/v1/admin/templates/sources/sync", {}, operator);
    const OriginalFetch = globalThis.fetch;
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      calls.push(String(input));
      return new Response("ok", { status: 200 });
    });
    try {
      const worker = (await import("./index")).default;
      const acked: string[] = [];
      const retried: string[] = [];
      await worker.queue(
        {
          messages: [
            {
              body: {
                type: "template_source_check",
                sourceId: "libreoffice-extensions",
              },
              ack: () => acked.push("source"),
              retry: () => retried.push("source"),
            },
            {
              body: { type: "template_source_check", sourceId: "not-a-source" },
              ack: () => acked.push("missing"),
              retry: () => retried.push("missing"),
            },
          ],
        },
        env,
      );
      expect(acked).toEqual(["source", "missing"]);
      expect(retried).toEqual([]);
      expect(calls).toEqual([
        "https://extensions.libreoffice.org/en/extensions?Tags%5B%5D=118&ord=download_d&start=0",
      ]);
      const checks = db
        .prepare("SELECT COUNT(*) AS count FROM template_source_checks")
        .get() as { count: number };
      expect(checks.count).toBe(1);
    } finally {
      vi.stubGlobal("fetch", OriginalFetch);
    }
  });
});

describe("Open source discovery", () => {
  it("reads public metadata and validates operator URLs", async () => {
    expect(
      (
        await request("/api/v1/repositories/get_repository_details", {
          name: "pallets/flask",
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await request("/api/v1/repositories/compare_repositories", {
          names: Array(5).fill("pallets/flask"),
        })
      ).status,
    ).toBe(400);
    const path = "/api/v1/admin/repositories";
    expect((await request(path)).status).toBe(401);
    expect(
      (
        await request(
          path,
          { url: "https://github.com@localhost/x/y" },
          operator,
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await request(
          path,
          { url: "https://github.com/pallets/flask" },
          operator,
        )
      ).status,
    ).toBe(503);
  });
  it("queues, snapshots, reviews and conditionally refreshes a public record", async () => {
    const { processRepository, scheduleRepositories } =
      await import("./repositories.ts");
    const queue = vi.fn();
    env.OS_ENABLED = "1";
    env.TEMPLATE_IMPORT_QUEUE = { send: queue };
    const path = "/api/v1/admin/repositories";
    const response = await request(
      path,
      { url: "https://github.com/pallets/flask" },
      operator,
    );
    expect(response.status).toBe(202);
    const { id } = (await response.json()) as { id: string };
    const raw = {
      id: 42,
      full_name: "pallets/flask",
      private: false,
      description: "fixture",
      homepage: null,
      topics: ["python"],
      stargazers_count: 100,
      forks_count: 10,
      open_issues_count: 2,
      language: "Python",
      license: { spdx_id: "MIT" },
      created_at: "2020-01-01T00:00:00Z",
      updated_at: "2020-01-01T00:00:00Z",
      pushed_at: new Date().toISOString(),
      default_branch: "main",
      archived: false,
      fork: false,
    };
    const mock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        Response.json(raw, { headers: { etag: '"fixture"' } }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 304 }));
    try {
      await processRepository(env, id);
      await processRepository(env, id);
      expect(mock).toHaveBeenCalledTimes(1);
      expect(
        db.prepare("SELECT status FROM os_repositories").get()?.status,
      ).toBe("review");
      expect(
        (await request(path, { id: 42, status: "published" }, operator)).status,
      ).toBe(200);
      db.exec("UPDATE os_repositories SET due=0");
      await scheduleRepositories(env);
      await processRepository(env, "refresh:42");
      expect(
        (mock.mock.calls[1]?.[1]?.headers as Headers).get("if-none-match"),
      ).toBe('"fixture"');
      expect(db.prepare("SELECT count(*) n FROM os_snapshots").get()?.n).toBe(
        1,
      );
      expect((await request(path, undefined, operator)).status).toBe(200);
      const exportResponse = await request(
        path + "/export",
        undefined,
        operator,
      );
      expect(
        ((await exportResponse.json()) as { items: unknown[] }).items,
      ).toHaveLength(1);
      const trends = "/api/v1/repositories/get_trending_repositories";
      expect(await (await request(trends, { days: 7 })).json()).toMatchObject({
        insufficientHistory: true,
      });
      db.exec(
        "INSERT INTO os_snapshots SELECT repo,day-7,at-604800000,50,4 FROM os_snapshots",
      );
      expect(await (await request(trends, { days: 7 })).json()).toMatchObject({
        total: 1,
        items: [{ delta: { stars: 50, forks: 6 } }],
      });
      await request(path, { id: 42, status: "hidden" }, operator);
      expect(await (await request(trends, { days: 7 })).json()).toMatchObject({
        total: 0,
      });
    } finally {
      mock.mockRestore();
    }
  });
});
