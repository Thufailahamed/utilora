import { open, realpath } from "node:fs/promises";
import { resolve, relative, isAbsolute } from "node:path";
import { constants } from "node:fs";
import { randomUUID } from "node:crypto";
import type { FileReference } from "./index.ts";
export async function readAllowedFile(
  root: string,
  requested: string,
  limit = 1_000_000,
): Promise<FileReference> {
  const canonicalRoot = await realpath(root),
    canonicalFile = await realpath(resolve(canonicalRoot, requested));
  const path = relative(canonicalRoot, canonicalFile);
  if (path.startsWith("..") || isAbsolute(path) || !path)
    throw new Error("File outside permitted directory");
  const file = await open(
    canonicalFile,
    constants.O_RDONLY | constants.O_NOFOLLOW,
  );
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > limit)
      throw new Error("Invalid file or size");
    const buffer = new Uint8Array(limit + 1);
    const { bytesRead } = await file.read(buffer, 0, buffer.length, 0);
    if (bytesRead > limit) throw new Error("File exceeds size limit");
    return {
      id: randomUUID(),
      name: path.split("/").at(-1)!,
      mime: "application/octet-stream",
      size: bytesRead,
      bytes: buffer.slice(0, bytesRead),
    };
  } finally {
    await file.close();
  }
}
