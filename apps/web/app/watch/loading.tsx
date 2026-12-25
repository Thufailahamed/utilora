export default function WatchLoading() {
  return (
    <div className="space-y-10 animate-pulse">
      <div className="h-[420px] w-full rounded-2xl bg-zinc-900" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <div className="aspect-[2/3] w-full rounded-lg bg-zinc-900" />
            <div className="h-4 w-3/4 rounded bg-zinc-900" />
            <div className="h-3 w-1/2 rounded bg-zinc-900" />
          </div>
        ))}
      </div>
    </div>
  );
}
