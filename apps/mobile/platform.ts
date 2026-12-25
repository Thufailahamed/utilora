import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Crypto from "expo-crypto";
import * as Sharing from "expo-sharing";
import * as SecureStore from "expo-secure-store";
export async function pickFile(limit = 1_000_000) {
  const selection = await DocumentPicker.getDocumentAsync({
    copyToCacheDirectory: true,
  });
  if (selection.canceled) return null;
  const selected = selection.assets[0]!;
  const file = new File(selected.uri);
  try {
    if (file.size > limit) throw Error("File exceeds limit");
    const data = await file.bytes();
    if (data.length > limit) throw Error("File exceeds limit");
    return {
      id: Crypto.randomUUID(),
      name: selected.name,
      mime: selected.mimeType ?? "application/octet-stream",
      size: data.length,
      bytes: data,
    };
  } finally {
    if (file.exists) file.delete();
  }
}
export async function shareResult(
  content: string,
  format: "svg" | "json" | "txt",
) {
  if (!(await Sharing.isAvailableAsync())) throw Error("Sharing unavailable");
  const file = new File(
    Paths.cache,
    `utilora-${Crypto.randomUUID()}.${format}`,
  );
  try {
    file.create();
    file.write(content);
    await Sharing.shareAsync(file.uri);
  } finally {
    if (file.exists) file.delete();
  }
}
export const secureStorage = {
  get: (key: string) => SecureStore.getItemAsync(key),
  set: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  remove: (key: string) => SecureStore.deleteItemAsync(key),
};
