import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  bucketReader,
  homeFileResponse,
  type HomeBucket,
  type HomeFile,
} from "../../../../lib/home-media";

// Pictures and 3D models of the home library. They live in a private R2
// bucket; on a developer machine they are read from apps/web/home-media.
// Lists and records are plain static files and never reach this route.
export const dynamic = "force-dynamic";

async function readLocal(key: string): Promise<HomeFile | null> {
  try {
    const { readFile } = await import("node:fs/promises");
    // Resolved at run time, so the files stay out of the server bundle.
    const cwd = globalThis["process"].cwd();
    const bytes = await readFile([cwd, "home-media", key].join("/"));
    return { body: new Uint8Array(bytes), etag: "", size: bytes.length };
  } catch {
    return null;
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ folder: string; file: string }> },
) {
  const { folder, file } = await context.params;
  let bucket: HomeBucket | undefined;
  try {
    bucket = (getCloudflareContext().env as { HOME_LIBRARY?: HomeBucket })
      .HOME_LIBRARY;
  } catch {
    // Not running in a Worker.
  }
  return homeFileResponse(
    `${folder}/${file}`,
    request,
    bucket ? bucketReader(bucket) : readLocal,
  );
}
