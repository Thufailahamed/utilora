"use client";

import { Star } from "lucide-react";
import {
  readFavorites,
  toggleFavorite,
  useLocalValue,
} from "@/lib/local-store";
import { useToast } from "./toast";
import { cx } from "./primitives";

export function FavoriteButton({
  toolId,
  toolName,
  className = "icon-button",
  withLabel = false,
}: {
  toolId: string;
  toolName: string;
  className?: string;
  withLabel?: boolean;
}) {
  const favorites = useLocalValue(readFavorites, []);
  const selected = favorites.includes(toolId);
  const { notify } = useToast();

  return (
    <button
      type="button"
      className={cx(className, selected && "is-favorite")}
      aria-label={
        withLabel
          ? `${selected ? "Favorited" : "Add favorite"}: ${toolName}${selected ? ", remove favorite" : ""}`
          : `${selected ? "Remove" : "Add"} ${toolName} favorite`
      }
      aria-pressed={selected}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        const added = toggleFavorite(toolId);
        notify(
          added
            ? `${toolName} added to favorites.`
            : `${toolName} removed from favorites.`,
        );
      }}
    >
      <Star
        size={withLabel ? 16 : 18}
        fill={selected ? "currentColor" : "none"}
        aria-hidden="true"
      />
      {withLabel && <span>{selected ? "Favorited" : "Add favorite"}</span>}
    </button>
  );
}
