import { Skeleton } from "@/components/ui/primitives";

/** Use it as `loading.tsx` only where the address always exists: a loading
    boundary sends status 200 before the page can answer 404. */
export default function PageLoading() {
  return (
    <div role="status" aria-live="polite" style={{ paddingTop: 22 }}>
      <span className="sr-only">Loading page…</span>
      <Skeleton className="loading-title" lines={1} />
      <div className="loading-grid">
        {Array.from({ length: 6 }, (_, index) => (
          <div className="panel" key={index}>
            <Skeleton lines={4} />
          </div>
        ))}
      </div>
    </div>
  );
}
