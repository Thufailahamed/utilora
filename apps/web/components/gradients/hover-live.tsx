"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motionOff } from "@/components/home/motion";
import { LiveGradient } from "./live";

/** Still artwork that plays under a mouse. Only one plays at a time. */
export function HoverLive({
  id,
  className = "",
  children,
}: {
  /** Leave out for designs that have no moving version. */
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  const [live, setLive] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <span
      className={`grad-hover ${className}`}
      onPointerEnter={(event) => {
        if (!id || event.pointerType !== "mouse" || motionOff()) return;
        // Passing over a row of cards should not start each one.
        timer.current = window.setTimeout(() => setLive(true), 110);
      }}
      onPointerLeave={() => {
        clearTimeout(timer.current);
        setLive(false);
      }}
    >
      {children}
      {live && id && <LiveGradient id={id} bend />}
    </span>
  );
}
