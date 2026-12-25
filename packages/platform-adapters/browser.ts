import type { FileReference, StorageAdapter } from "./index.ts";
export async function readBrowserFile(
  file: File,
  limit = 1_000_000,
): Promise<FileReference> {
  if (file.size > limit) throw new Error("File exceeds size limit");
  return {
    id: crypto.randomUUID(),
    name: file.name,
    mime: file.type,
    size: file.size,
    bytes: new Uint8Array(await file.arrayBuffer()),
  };
}
export const browserStorage: StorageAdapter = {
  async get(key) {
    return localStorage.getItem(key);
  },
  async set(key, value) {
    localStorage.setItem(key, value);
  },
  async remove(key) {
    localStorage.removeItem(key);
  },
};
export function download(name: string, mime: string, content: string) {
  const uri = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement("a");
  link.href = uri;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(uri), 1000);
}
