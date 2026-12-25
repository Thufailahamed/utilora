"use client";

import dynamic from "next/dynamic";
import { dailyWorkspaceConfig } from "@/lib/daily-data";

const loading = (label: string) => () => (
  <div className="daily-panel daily-panel-loading" role="status">
    Loading {label}…
  </div>
);

const CollectionPanel = dynamic(
  () => import("./collection-panel").then((module) => module.CollectionPanel),
  { ssr: false, loading: loading("your workspace") },
);

const TimerPanel = dynamic(
  () => import("./timer-panel").then((module) => module.TimerPanel),
  { ssr: false, loading: loading("the timer") },
);

const ClockPanel = dynamic(
  () => import("./clock-panel").then((module) => module.ClockPanel),
  { ssr: false, loading: loading("the clock") },
);

const CalendarPanel = dynamic(
  () => import("./calendar-panel").then((module) => module.CalendarPanel),
  { ssr: false, loading: loading("the calendar") },
);

const MatrixPanel = dynamic(
  () => import("./matrix-panel").then((module) => module.MatrixPanel),
  { ssr: false, loading: loading("the comparison") },
);

/**
 * The interactive layer above a Daily tool's calculation form.
 * Every panel is local-first, lazy loaded and driven by daily-data.ts.
 */
export function DailyWorkspace({
  toolId,
  name,
}: {
  toolId: string;
  name: string;
}) {
  const config = dailyWorkspaceConfig(toolId);
  switch (config.kind) {
    case "timer":
      return <TimerPanel config={config.timer!} />;
    case "clock":
      return <ClockPanel config={config.clock!} />;
    case "collection":
      return (
        <CollectionPanel
          toolId={toolId}
          name={name}
          config={config.collection!}
        />
      );
    case "calendar":
      return (
        <CalendarPanel toolId={toolId} name={name} config={config.calendar!} />
      );
    case "matrix":
      return (
        <MatrixPanel toolId={toolId} name={name} config={config.matrix!} />
      );
    default:
      return null;
  }
}
