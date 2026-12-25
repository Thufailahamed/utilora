export function AdSlot({
  slotKey,
  minHeightPx = 90,
  enabled = false,
}: {
  slotKey: string;
  minHeightPx?: number;
  enabled?: boolean;
}) {
  // Live advertisements remain disabled until account & policy approval.
  if (!enabled) return null;

  return (
    <aside
      aria-label="Sponsored placement"
      data-ad-slot={slotKey}
      style={{ minHeight: `${minHeightPx}px` }}
      className="my-6 flex items-center justify-center rounded-lg border border-white/10 bg-zinc-950/60 p-4 text-xs uppercase tracking-widest text-zinc-500"
    >
      Advertisement · {slotKey}
    </aside>
  );
}
