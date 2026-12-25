// Answers for the files of the design library, /design/**/*.<ext>. They live in
// a private R2 bucket, filled by scripts/design/upload.ts, and are kept out of
// the Worker's static assets by public/.assetsignore. Pages below /design have
// no file extension, so the two never share an address. Outside Cloudflare,
// Next serves the same files from public/design.
const TYPES: Record<string, string> = {
  webp: "image/webp",
  json: "application/json",
  html: "text/html; charset=utf-8",
  txt: "text/plain; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
};

export type DesignBucket = {
  get(key: string): Promise<{
    body: ReadableStream;
    httpEtag: string;
    size: number;
    json<T>(): Promise<T>;
  } | null>;
};

/** The bucket key for an address, or null when it is not a library file. */
export function designFileKey(pathname: string) {
  const key = /^\/design\/([A-Za-z0-9._/@+-]{1,300})$/.exec(pathname)?.[1];
  const ext = key && /\.([a-z]+)$/.exec(key)?.[1];
  return ext && Object.hasOwn(TYPES, ext) ? key : null;
}

function access(key: string): Record<string, string> {
  // Effect previews run in sandboxed frames without an origin, and copied
  // effects run on other sites, so these may be read from anywhere.
  if (/^effects\/(?:img|vendor)\//.test(key))
    return {
      "Access-Control-Allow-Origin": "*",
      "Cross-Origin-Resource-Policy": "cross-origin",
    };
  // Demo pages hold code from other projects. Opened on their own, they run
  // without access to this site: no storage, no cookies, no same-origin
  // requests.
  if (key.endsWith(".html"))
    return {
      "Content-Security-Policy":
        "sandbox allow-scripts allow-forms allow-modals",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Robots-Tag": "noindex",
    };
  return { "Cross-Origin-Resource-Policy": "same-origin" };
}

export async function designFileResponse(
  key: string,
  request: Request,
  bucket: DesignBucket,
) {
  const found = await bucket.get(key);
  if (!found)
    return new Response("Not found\n", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  const ext = key.slice(key.lastIndexOf(".") + 1);
  const headers = {
    "Content-Type": TYPES[ext] ?? "application/octet-stream",
    // Names stay the same when an import changes a file, so lists and code
    // are checked again after an hour.
    "Cache-Control":
      ext === "webp"
        ? "public, max-age=604800, stale-while-revalidate=2592000"
        : "public, max-age=3600, stale-while-revalidate=86400",
    "X-Content-Type-Options": "nosniff",
    ETag: found.httpEtag,
    ...access(key),
  };
  // Cloudflare marks the tag as weak when it compresses an answer.
  const known = request.headers.get("if-none-match")?.replace(/^W\//, "");
  if (known === found.httpEtag || request.method === "HEAD") {
    await found.body.cancel();
    return known === found.httpEtag
      ? new Response(null, { status: 304, headers })
      : new Response(null, {
          headers: { ...headers, "Content-Length": String(found.size) },
        });
  }
  return new Response(found.body, {
    headers: { ...headers, "Content-Length": String(found.size) },
  });
}
