"use client";
import Link from "next/link";
import { useState } from "react";
import { Bookmark, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/dialog";
import { dealsApi } from "@/lib/deals/client";
import type { DealCard } from "@/lib/deals/types";
import { DealGrid, DealTile } from "./card";
import { Gate, useMember } from "./gate";
import { AlertButton } from "./save";
import { useDeals } from "./provider";

interface Data {
  items: DealCard[];
  collections: { id: string; name: string; deals: string[] }[];
}
interface Feed {
  items: DealCard[];
  fallback: DealCard[];
}
export function Saved() {
  const { me, withProfile } = useDeals();
  const { data, error, reload } = useMember<Data>("/member/saves");
  const feed = useMember<Feed>("/member/feed");
  const [open, setOpen] = useState("");
  const [removing, setRemoving] = useState(false);
  const set = data?.collections.find((c) => c.id === open);
  // Unsaving on this page takes effect at once.
  const mine = data?.items.filter((d) => me?.saved.includes(d.id)) ?? [];
  const shown = set ? mine.filter((d) => set.deals.includes(d.id)) : mine;
  const change = (id: string, body: object) =>
    withProfile(async () => {
      await dealsApi(`/member/collections/${id}`, body);
      await reload();
    });
  return (
    <Gate
      title="Saved offers"
      intro="Your saved offers, grouped the way you like. Ended offers stay here and are marked."
      error={error}
      loading={!data}
      retry={() => void reload()}
    >
      <div className="dl-row">
        <button
          type="button"
          className="chip"
          aria-pressed={!set}
          onClick={() => setOpen("")}
        >
          All ({mine.length})
        </button>
        {data?.collections.map((c) => (
          <button
            key={c.id}
            type="button"
            className="chip"
            aria-pressed={open === c.id}
            onClick={() => setOpen(c.id)}
          >
            {c.name} ({mine.filter((d) => c.deals.includes(d.id)).length})
          </button>
        ))}
        <form
          className="dl-row"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const name = String(new FormData(form).get("name"));
            void withProfile(async () => {
              const { id } = await dealsApi<{ id: string }>(
                "/member/collections",
                { name },
              );
              form.reset();
              await reload();
              setOpen(id);
            });
          }}
        >
          <input
            className="input dl-short"
            name="name"
            required
            maxLength={60}
            placeholder="New collection"
            aria-label="Name of a new collection"
          />
          <button className="button button-secondary">Add</button>
        </form>
      </div>
      {set && (
        <div className="dl-row">
          <button
            type="button"
            className="button button-ghost"
            onClick={() => setRemoving(true)}
          >
            <Trash2 size={16} aria-hidden="true" />
            Delete “{set.name}”
          </button>
        </div>
      )}
      {mine.length === 0 ? (
        <EmptyState
          icon={<Bookmark size={26} />}
          title="Nothing saved yet"
          description="Press the bookmark on any offer to keep it here."
          actions={
            <Link href="/deals/browse" className="button button-primary">
              See all offers
            </Link>
          }
        />
      ) : (
        <>
          <div className="dl-row">
            <AlertButton
              kind="saved_expiring"
              label="Tell me before saved offers end"
            />
          </div>
          <div className="dl-grid">
            {(set && !shown.length ? [] : shown).map((d) => (
              <div key={d.id} className="dl-saved">
                <DealTile deal={d} />
                {data!.collections.length > 0 && (
                  <label className="dl-inline">
                    <span className="sr-only">
                      Put {d.title} in a collection
                    </span>
                    <select
                      className="select"
                      value=""
                      onChange={(e) => {
                        const [act, id] = e.target.value.split(":");
                        if (id) void change(id, { [act!]: d.id });
                      }}
                    >
                      <option value="">Collections…</option>
                      {data!.collections.map((c) =>
                        c.deals.includes(d.id) ? (
                          <option key={c.id} value={`remove:${c.id}`}>
                            Remove from {c.name}
                          </option>
                        ) : (
                          <option key={c.id} value={`add:${c.id}`}>
                            Add to {c.name}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                )}
              </div>
            ))}
          </div>
          {set && !shown.length && (
            <p className="dl-muted">
              This collection is empty. Choose “All” and add offers to it.
            </p>
          )}
        </>
      )}
      {feed.data &&
        (feed.data.items.length > 0 || feed.data.fallback.length > 0) && (
          <section className="dl-section">
            <div className="dl-section-head">
              <h2>
                {feed.data.items.length
                  ? "New from what you follow"
                  : "Popular now"}
              </h2>
              {!feed.data.items.length && (
                <p>Follow stores and categories to make this list yours.</p>
              )}
            </div>
            <DealGrid
              deals={(feed.data.items.length
                ? feed.data.items
                : feed.data.fallback
              ).slice(0, 12)}
            />
          </section>
        )}
      <ConfirmDialog
        open={removing}
        onClose={() => setRemoving(false)}
        onConfirm={async () => {
          if (set) await change(set.id, { delete: true });
          setOpen("");
        }}
        title="Delete this collection?"
        description="The offers in it stay saved."
      />
    </Gate>
  );
}
