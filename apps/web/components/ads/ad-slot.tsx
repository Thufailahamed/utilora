"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { X } from "lucide-react";
import {
  adsenseUnitAttributes,
  normalizePlacementId,
  type LegacyAdPlacement,
  type PageType,
  type PlacementId,
} from "@utilora/product-infrastructure";
import {
  loadAdSenseScript,
  pushAdSenseSlot,
} from "@/lib/monetization/adsense-loader";
import { useMonetization } from "@/components/ads/monetization-provider";

export const AD_ANCHOR_DISMISSED_KEY = "utilora.ads-anchor-dismissed";

type AdSlotState = "loading" | "ready" | "placeholder" | "unavailable";

export function AdSlot({
  placement = "homepage_between_sections",
  index = 0,
  pageType,
  categoryId,
  contentLength,
  className,
}: {
  placement?: PlacementId | LegacyAdPlacement;
  index?: number;
  pageType?: PageType;
  categoryId?: string;
  contentLength?: number;
  className?: string;
}) {
  const monetization = useMonetization();
  const placementId = normalizePlacementId(placement);
  const { ready, config, decide, reportAdEvent } = monetization;
  const decision = ready
    ? decide({ placementId, index, pageType, categoryId, contentLength })
    : null;
  const [state, setState] = useState<AdSlotState>("loading");
  const [anchorDismissed, setAnchorDismissed] = useState(false);
  const insRef = useRef<HTMLModElement | null>(null);
  const pushedRef = useRef(false);
  const reportedRef = useRef(new Set<string>());
  const mountedRef = useRef(true);

  const isAnchor = placementId === "mobile_anchor";
  const eligible = Boolean(decision?.eligible);
  const providerId = decision?.providerId ?? null;
  const unit = decision?.unit ?? null;
  const publisherId = config.provider.publisherId;
  const targetKey = `${placementId}:${index}:${unit?.id ?? ""}:${publisherId ?? ""}:${providerId ?? ""}`;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (isAnchor) {
      try {
        setAnchorDismissed(
          window.sessionStorage.getItem(AD_ANCHOR_DISMISSED_KEY) === "1",
        );
      } catch {
        // Session storage can be unavailable.
      }
    }
  }, [isAnchor]);

  useEffect(() => {
    pushedRef.current = false;
    reportedRef.current = new Set();
    setState("loading");
  }, [targetKey]);

  const report = (status: "requested" | "filled" | "unfilled" | "failed") => {
    if (reportedRef.current.has(status)) return;
    reportedRef.current.add(status);
    reportAdEvent(placementId, status, { pageType, categoryId });
  };

  useEffect(() => {
    if (!eligible || !decision || !unit) return;
    if (decision.providerId === "placeholder") {
      setState("placeholder");
      return;
    }
    if (!publisherId) {
      setState("unavailable");
      return;
    }
    let cancelled = false;
    report("requested");
    loadAdSenseScript(publisherId)
      .then(() => {
        if (cancelled || !mountedRef.current) return;
        setState("ready");
        if (pushedRef.current || !insRef.current) return;
        if (pushAdSenseSlot()) pushedRef.current = true;
        else {
          setState("unavailable");
          report("failed");
        }
      })
      .catch(() => {
        if (cancelled || !mountedRef.current) return;
        setState("unavailable");
        report("failed");
      });
    return () => {
      cancelled = true;
    };
  }, [eligible, decision?.providerId, unit?.id, publisherId, targetKey]);

  useEffect(() => {
    if (!eligible || providerId !== "adsense" || state !== "ready") return;
    const ins = insRef.current;
    if (!ins) return;
    const sync = () => {
      const status = ins.getAttribute("data-ad-status");
      if (status === "filled") {
        setState("ready");
        report("filled");
      } else if (status === "unfilled") {
        setState("unavailable");
        report("unfilled");
      }
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(ins, {
      attributes: true,
      attributeFilter: ["data-ad-status"],
    });
    const timeout = window.setTimeout(() => {
      if (!ins.getAttribute("data-ad-status") && mountedRef.current) {
        setState("unavailable");
      }
    }, 9000);
    return () => {
      observer.disconnect();
      window.clearTimeout(timeout);
    };
  }, [eligible, providerId, state]);

  useEffect(() => {
    if (!isAnchor || !eligible || anchorDismissed) return;
    if (state === "unavailable" && decision?.providerId !== "placeholder")
      return;
    document.body.classList.add("has-anchor-ad");
    return () => document.body.classList.remove("has-anchor-ad");
  }, [anchorDismissed, decision?.providerId, eligible, isAnchor, state]);

  if (!ready || !decision || !eligible || !unit) return null;
  if (isAnchor && anchorDismissed) return null;
  if (isAnchor && state === "unavailable") return null;

  const classes = [
    "ad-slot",
    isAnchor ? "ad-slot-anchor" : "",
    `ad-slot-${placementId}`,
    unit.format === "sidebar" ? "ad-slot-sidebar" : "",
    unit.format === "in-feed" ? "ad-slot-infeed" : "",
    state === "unavailable" ? "is-unavailable" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  const style = {
    "--ad-reserved-height": `${decision.reservedHeight || 260}px`,
  } as CSSProperties;

  if (state === "placeholder") {
    return (
      <aside
        className={classes}
        data-placement={placementId}
        data-ad-state="placeholder"
        data-ad-provider="placeholder"
        aria-label="Advertisement placeholder"
        style={style}
      >
        <div className="ad-slot-header">
          <span className="ad-slot-label">Advertisement</span>
        </div>
        <div className="ad-slot-placeholder">
          <strong>Development placeholder</strong>
          <span>
            No provider script is loaded and no ad request or impression is
            generated.
          </span>
        </div>
      </aside>
    );
  }

  const attributes = unit
    ? adsenseUnitAttributes(unit)
    : ({} as Record<string, string>);
  return (
    <aside
      className={classes}
      data-placement={placementId}
      data-ad-state={state}
      data-ad-provider="adsense"
      aria-label="Advertisement"
      style={style}
    >
      <div className="ad-slot-header">
        <span className="ad-slot-label">Advertisement</span>
        {isAnchor && (
          <button
            type="button"
            className="ad-slot-dismiss"
            onClick={() => {
              setAnchorDismissed(true);
              try {
                window.sessionStorage.setItem(AD_ANCHOR_DISMISSED_KEY, "1");
              } catch {
                // Ignore unavailable session storage.
              }
            }}
          >
            <X size={15} aria-hidden="true" />
            Dismiss ad
          </button>
        )}
      </div>
      {state === "unavailable" ? (
        <div className="ad-slot-fallback" role="status">
          No advertisement is available here right now.
        </div>
      ) : (
        <ins
          ref={insRef}
          className="adsbygoogle"
          style={{ display: "block" }}
          data-ad-client={publisherId ?? ""}
          data-ad-slot={unit.slotId ?? ""}
          data-ad-format={attributes["data-ad-format"] ?? "auto"}
          data-ad-layout={attributes["data-ad-layout"]}
          data-ad-layout-key={attributes["data-ad-layout-key"]}
          data-full-width-responsive={
            attributes["data-full-width-responsive"] ?? "true"
          }
        />
      )}
      {state === "loading" && (
        <span className="sr-only" role="status">
          Loading advertisement
        </span>
      )}
    </aside>
  );
}
