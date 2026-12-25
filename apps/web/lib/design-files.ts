// Server-only reader for the JSON files of the design library: from the R2
// bucket on Cloudflare, and from public/design elsewhere.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { DesignBucket } from "./design-media";

export async function readDesign<T>(path: string): Promise<T> {
  let bucket: DesignBucket | undefined;
  try {
    bucket = (getCloudflareContext().env as { DESIGN_LIBRARY?: DesignBucket })
      .DESIGN_LIBRARY;
  } catch {
    // Not running on Cloudflare.
  }
  if (bucket) {
    const file = await bucket.get(path);
    if (!file) throw Error(`Design file unavailable: ${path}`);
    return file.json<T>();
  }
  const { readFile } = await import("node:fs/promises");
  // The folder is resolved at run time: tracing it would copy every asset
  // into the server bundle.
  const cwd = globalThis["process"].cwd();
  for (const base of ["public", "apps/web/public"])
    try {
      return JSON.parse(
        await readFile([cwd, base, "design", path].join("/"), "utf8"),
      ) as T;
    } catch (error) {
      if ((error as { code?: string }).code !== "ENOENT") throw error;
    }
  throw Error(`Design file unavailable: ${path}`);
}
