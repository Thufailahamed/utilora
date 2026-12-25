export interface FileReference {
  id: string;
  name: string;
  mime: string;
  size: number;
  bytes?: Uint8Array;
  localUri?: string;
  remoteKey?: string;
  ownerId?: string;
  expiresAt?: number;
}
export interface FileAdapter {
  select?(): Promise<FileReference | null>;
  read(file: FileReference, limit: number): Promise<Uint8Array>;
  write?(name: string, mime: string, data: Uint8Array): Promise<FileReference>;
  remove?(file: FileReference): Promise<void>;
}
export interface StorageAdapter {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}
export interface PlatformAdapter {
  files: FileAdapter;
  storage: StorageAdapter;
  secureStorage?: StorageAdapter;
  clipboard?: { copy(text: string): Promise<void> };
  sharing?: { share(file: FileReference): Promise<void> };
  network?: { online(): Promise<boolean> };
  notifications?: { requestPermission(): Promise<boolean> };
  haptics?: { success(): Promise<void> };
}
export interface SyncRecord<T> {
  id: string;
  updatedAt: number;
  deletedAt?: number;
  revision: number;
  value: T;
}
export function mergeRecord<T>(local: SyncRecord<T>, remote: SyncRecord<T>) {
  if (local.id !== remote.id) throw new Error("Record identity mismatch");
  return remote.revision > local.revision ||
    (remote.revision === local.revision && remote.updatedAt > local.updatedAt)
    ? remote
    : local;
}
