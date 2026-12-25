"use client";
import { useState } from "react";
import { Bell, Bookmark, Check, Plus } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { dealsApi } from "@/lib/deals/client";
import { useDeals } from "./provider";

export function SaveButton({
  id,
  title,
  full = false,
}: {
  id: string;
  title: string;
  full?: boolean;
}) {
  const { me, reload, withProfile } = useDeals();
  const [busy, setBusy] = useState(false);
  const saved = me?.saved.includes(id) ?? false;
  async function toggle() {
    setBusy(true);
    await withProfile(async () => {
      await dealsApi("/member/save", { deal: id, saved: !saved });
      await reload();
    });
    setBusy(false);
  }
  return (
    <button
      type="button"
      className={full ? "button button-secondary" : "icon-button dl-save"}
      aria-pressed={saved}
      aria-label={full ? undefined : `Save ${title}`}
      disabled={busy}
      onClick={() => void toggle()}
    >
      <Bookmark
        size={17}
        fill={saved ? "currentColor" : "none"}
        aria-hidden="true"
      />
      {full && (saved ? "Saved" : "Save")}
    </button>
  );
}
export function FollowButton({
  kind,
  target,
  name,
}: {
  kind: "merchant" | "category" | "brand";
  target: string;
  name: string;
}) {
  const { me, reload, withProfile } = useDeals();
  const on =
    me?.follows.some((f) => f.kind === kind && f.target === target) ?? false;
  return (
    <button
      type="button"
      className="button button-secondary"
      aria-pressed={on}
      onClick={() =>
        void withProfile(async () => {
          await dealsApi("/member/follow", { kind, target, on: !on });
          await reload();
        })
      }
    >
      {on ? (
        <Check size={16} aria-hidden="true" />
      ) : (
        <Plus size={16} aria-hidden="true" />
      )}
      {on ? "Following" : "Follow"}
      <span className="sr-only"> {name}</span>
    </button>
  );
}
export function AlertButton({
  kind,
  target,
  label,
  targetMinor,
  currency,
}: {
  kind: string;
  target?: string;
  label: string;
  targetMinor?: number;
  currency?: string;
}) {
  const { withProfile } = useDeals();
  const { notify } = useToast();
  return (
    <button
      type="button"
      className="button button-secondary"
      onClick={() =>
        void withProfile(async () => {
          await dealsApi("/member/alerts", {
            kind,
            target,
            targetMinor,
            currency,
          });
          notify("Alert added. Change it under Alerts.");
        })
      }
    >
      <Bell size={16} aria-hidden="true" />
      {label}
    </button>
  );
}
