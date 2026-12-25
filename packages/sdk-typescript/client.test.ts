import { afterEach, it, expect, vi } from "vitest";
import { UtiloraClient, UtiloraError } from "./index";
afterEach(() => vi.unstubAllGlobals());
it("authenticates and executes tools", async () => {
  const fetcher = vi.fn(async (_url: URL, init: RequestInit) => {
    expect(new Headers(init.headers).get("Authorization")).toBe(
      "Bearer test-token",
    );
    expect(JSON.parse(String(init.body))).toEqual({
      a: 20,
      b: 150,
      mode: "of",
    });
    return Response.json({
      id: "test",
      state: "completed",
      output: { value: 30 },
    });
  });
  vi.stubGlobal("fetch", fetcher);
  expect(
    (
      await new UtiloraClient("https://api.example.org", "test-token").execute<{
        value: number;
      }>("percentage_calculator", { a: 20, b: 150, mode: "of" })
    ).output.value,
  ).toBe(30);
});
it("returns structured HTTP errors", async () => {
  vi.stubGlobal("fetch", async () =>
    Response.json({ error: { code: "QUOTA_EXCEEDED" } }, { status: 429 }),
  );
  await expect(
    new UtiloraClient("https://api.example.org").usage(),
  ).rejects.toBeInstanceOf(UtiloraError);
});
