"use client";
import { Bookmark, Check, GitCompareArrows } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { toggle, useList, type Item } from "@/lib/tech/store";

export function CompareButton({
  item,
  label = false,
}: {
  item: Item;
  label?: boolean;
}) {
  const on = useList("compare").some((x) => x.s === item.s);
  const { notify } = useToast();
  const list = useList("compare");
  return (
    <button
      type="button"
      className={label ? "tc-action" : "tc-round"}
      aria-pressed={on}
      aria-label={
        label
          ? undefined
          : `${on ? "Remove" : "Add"} ${item.n} ${on ? "from" : "to"} comparison`
      }
      onClick={() => {
        if (!on && list.length && list[0]!.c !== item.c)
          return notify(
            "Compare products of one kind. Clear the current comparison first.",
            "info",
          );
        if (toggle("compare", item) === "full")
          notify("You can compare up to six products.", "info");
      }}
    >
      {on ? (
        <Check size={18} aria-hidden />
      ) : (
        <GitCompareArrows size={18} aria-hidden />
      )}
      {label && (on ? "In comparison" : "Compare")}
    </button>
  );
}
export function SaveButton({
  item,
  label = false,
}: {
  item: Item;
  label?: boolean;
}) {
  const on = useList("saved").some((x) => x.s === item.s);
  return (
    <button
      type="button"
      className={label ? "tc-action" : "tc-round"}
      aria-pressed={on}
      aria-label={label ? undefined : `${on ? "Remove" : "Save"} ${item.n}`}
      onClick={() => toggle("saved", item)}
    >
      <Bookmark size={18} aria-hidden fill={on ? "currentColor" : "none"} />
      {label && (on ? "Saved" : "Save")}
    </button>
  );
}
