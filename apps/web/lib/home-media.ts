// Answers for pictures and 3D models of the home library. Shared by the Next
// route and by the Worker entry, which answers without loading the whole app.
const TYPES = { webp: "image/webp", glb: "model/gltf-binary" } as const;

export type HomeFile = {
  body: ReadableStream | Uint8Array<ArrayBuffer>;
  etag: string;
  size: number;
};
export type HomeBucket = {
  get(key: string): Promise<{
    body: ReadableStream;
    httpEtag: string;
    size: number;
  } | null>;
};

export const bucketReader =
  (bucket: HomeBucket) =>
  async (key: string): Promise<HomeFile | null> => {
    const found = await bucket.get(key);
    return (
      found && { body: found.body, etag: found.httpEtag, size: found.size }
    );
  };

/** Returns null for a name that cannot belong to the library. */
export function homeFileType(key: string) {
  const ext = /^[a-z-]{1,20}\/[a-z0-9-]{1,160}\.(webp|glb)$/.exec(key)?.[1];
  return ext ? TYPES[ext as keyof typeof TYPES] : null;
}

export async function homeFileResponse(
  key: string,
  request: Request,
  read: (key: string) => Promise<HomeFile | null>,
) {
  const type = homeFileType(key);
  const found = type ? await read(key) : null;
  if (!type || !found)
    return new Response("Not found\n", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  const headers = {
    "Content-Type": type,
    "Cache-Control": "public, max-age=604800, stale-while-revalidate=2592000",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
    ...(found.etag && { ETag: found.etag }),
  };
  if (found.etag && request.headers.get("if-none-match") === found.etag) {
    if (found.body instanceof ReadableStream) await found.body.cancel();
    return new Response(null, { status: 304, headers });
  }
  return new Response(found.body, {
    headers: { ...headers, "Content-Length": String(found.size) },
  });
}
