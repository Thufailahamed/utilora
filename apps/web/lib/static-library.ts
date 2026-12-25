// Server-only reader for the JSON files that ship with the static assets.
import { getCloudflareContext } from "@opennextjs/cloudflare";

type Assets = { fetch: (input: string | URL) => Promise<Response> };

export async function readStatic<T>(path: string): Promise<T> {
  let assets: Assets | undefined;
  try {
    assets = (getCloudflareContext().env as { ASSETS?: Assets }).ASSETS;
  } catch {
    // Not running on Cloudflare.
  }
  if (assets) {
    const response = await assets.fetch(`https://assets.local/${path}`);
    if (!response.ok) throw Error(`Library file unavailable: ${path}`);
    return (await response.json()) as T;
  }
  const { readFile } = await import("node:fs/promises");
  // The folder is resolved at run time: tracing it would copy every asset
  // into the server bundle.
  const cwd = globalThis["process"].cwd();
  for (const base of ["public", "apps/web/public"])
    try {
      return JSON.parse(
        await readFile([cwd, base, path].join("/"), "utf8"),
      ) as T;
    } catch (error) {
      if ((error as { code?: string }).code !== "ENOENT") throw error;
    }
  throw Error(`Library file unavailable: ${path}`);
}
