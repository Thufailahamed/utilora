"use client";

import { useState } from "react";
import { Check, FolderPlus, Layers, Plus } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import {
  createCollection,
  readCollections,
  toggleCollectionTool,
  useLocalValue,
} from "@/lib/local-store";
import { cx } from "./primitives";

export function CollectionPicker({
  toolId,
  toolName,
  className = "button button-secondary",
}: {
  toolId: string;
  toolName: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const collections = useLocalValue(readCollections, []);
  const { notify } = useToast();

  function create() {
    if (!name.trim()) {
      setError("Give the collection a name.");
      return;
    }
    try {
      createCollection(name, [toolId]);
      setName("");
      setError("");
      notify(`Created “${name.trim()}” with ${toolName}.`);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The collection could not be created.",
      );
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <Layers size={16} aria-hidden="true" />
        Save to collection
      </button>
      <Dialog
        open={open}
        onClose={() => {
          setOpen(false);
          setError("");
        }}
        title="Save to collection"
        description={`Choose one or more local collections for ${toolName}. Collections stay on this device.`}
        size="small"
        footer={
          <button
            type="button"
            className="button button-primary"
            onClick={() => setOpen(false)}
          >
            Done
          </button>
        }
      >
        <div className="stack">
          {collections.length === 0 ? (
            <p className="muted small">
              You do not have any collections yet. Create one below.
            </p>
          ) : (
            <div className="collection-picker-list">
              {collections.map((collection) => {
                const selected = collection.toolIds.includes(toolId);
                return (
                  <button
                    key={collection.id}
                    type="button"
                    className={cx(
                      "collection-picker-item",
                      selected && "is-selected",
                    )}
                    aria-pressed={selected}
                    onClick={() => {
                      toggleCollectionTool(collection.id, toolId);
                      notify(
                        selected
                          ? `Removed from ${collection.name}.`
                          : `Saved to ${collection.name}.`,
                      );
                    }}
                  >
                    <span
                      className="collection-picker-check"
                      aria-hidden="true"
                    >
                      {selected ? <Check size={14} /> : <Plus size={14} />}
                    </span>
                    <span>
                      <strong>{collection.name}</strong>
                      <span>
                        {collection.toolIds.length}{" "}
                        {collection.toolIds.length === 1 ? "tool" : "tools"}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <div className="field">
            <label className="field-label" htmlFor="new-collection-name">
              New collection
            </label>
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <input
                id="new-collection-name"
                className="input"
                value={name}
                maxLength={80}
                placeholder="e.g. Client proposals"
                onChange={(event) => {
                  setName(event.target.value);
                  setError("");
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    create();
                  }
                }}
              />
              <button
                type="button"
                className="button button-secondary"
                onClick={create}
              >
                <FolderPlus size={16} aria-hidden="true" />
                Create
              </button>
            </div>
            {error && (
              <span className="field-error" role="alert">
                {error}
              </span>
            )}
          </div>
        </div>
      </Dialog>
    </>
  );
}
