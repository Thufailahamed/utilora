export function ProviderBadge({
  name,
  monetizationType,
}: {
  name: string;
  monetizationType?: string;
}) {
  const label =
    monetizationType === "subscription"
      ? "Stream"
      : monetizationType === "free_with_ads"
        ? "Free w/ Ads"
        : monetizationType === "free"
          ? "Free"
          : monetizationType === "rent"
            ? "Rent"
            : monetizationType === "buy"
              ? "Buy"
              : null;

  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-zinc-200">
      <span>{name}</span>
      {label ? (
        <span className="text-[10px] uppercase tracking-wider text-amber-400">
          {label}
        </span>
      ) : null}
    </span>
  );
}
