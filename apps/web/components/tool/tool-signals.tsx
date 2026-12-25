"use client";

import { useEffect, useRef } from "react";
import { useMonetization } from "@/components/ads/monetization-provider";

/** Dispatches payload-free signals used by the consent-aware analytics layer. */
export function ToolSignals({
  toolId,
  categoryId,
}: {
  toolId: string;
  categoryId: string;
}) {
  const { ready, config, effectiveConsentState, gpcEnabled } =
    useMonetization();
  const sentRef = useRef<string | null>(null);
  useEffect(() => {
    if (
      !ready ||
      !config.analytics.firstPartyEnabled ||
      !effectiveConsentState.analytics ||
      (gpcEnabled && config.privacy.honourGpc)
    )
      return;
    const key = `${toolId}:${categoryId}`;
    if (sentRef.current === key) return;
    sentRef.current = key;
    // Defer until after the provider's effects have attached globally.
    const timer = window.setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent("utilora:tool-view", {
          detail: { toolId, categoryId },
        }),
      );
    }, 0);
    return () => window.clearTimeout(timer);
  }, [
    categoryId,
    config.analytics.firstPartyEnabled,
    config.privacy.honourGpc,
    effectiveConsentState.analytics,
    gpcEnabled,
    ready,
    toolId,
  ]);
  return null;
}
