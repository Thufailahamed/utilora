"use client";

import {
  createTransferStore,
  type TransferPayload,
  type TransferRecord,
} from "@utilora/tool-transfer";

let store: ReturnType<typeof createTransferStore> | null = null;

function getStore() {
  if (!store)
    store = createTransferStore({
      maxEntries: 80,
      maxTotalBytes: 128 * 1024 * 1024,
      defaultTtlMs: 30 * 60 * 1000,
    });
  return store;
}

function ownerId() {
  if (typeof window === "undefined") return "server";
  try {
    const existing = window.localStorage.getItem("utilora.temporary.owner");
    if (existing && /^[A-Za-z0-9_.:-]{8,100}$/.test(existing)) return existing;
    const created =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? `owner_${crypto.randomUUID()}`
        : `owner_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem("utilora.temporary.owner", created);
    return created;
  } catch {
    return "owner_memory";
  }
}

export function createLocalTransfer(
  payload: TransferPayload,
  sourceToolId: string | null,
): TransferRecord {
  return getStore().put({
    ownerId: ownerId(),
    payload,
    sourceToolId,
    ttlMs: 30 * 60 * 1000,
  });
}

export function readLocalTransfer(id: string): TransferRecord | null {
  return getStore().get(id, ownerId());
}

export function deleteLocalTransfer(id: string) {
  return getStore().delete(id, ownerId());
}

export function listLocalTransfers() {
  return getStore().list(ownerId());
}

export function cleanupLocalTransfers() {
  return getStore().cleanup();
}
