"use client";
import { ErrorState } from "@/components/ui/primitives";

export default function DealsFailure({ reset }: { reset: () => void }) {
  return (
    <ErrorState
      title="Offers are not available right now"
      description="The deals service did not answer. Nothing is lost; saved offers and alerts are still there."
      action={
        <button type="button" className="button button-primary" onClick={reset}>
          Try again
        </button>
      }
    />
  );
}
