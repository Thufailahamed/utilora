"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { formatBytes } from "@/lib/format";
import { webFiles } from "@/lib/processing-files";
import {
  cleanupLocalTransfers,
  listLocalTransfers,
} from "@/lib/transfer-client";
import { pdfTray } from "@/lib/pdf-tray";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";

export function TemporaryFilesSetting() {
  const [stats, setStats] = useState<{
    count: number;
    bytes: number;
    transfers: number;
  } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const { notify } = useToast();

  const refresh = useCallback(async () => {
    try {
      cleanupLocalTransfers();
      const [temp, transfers] = await Promise.all([
        webFiles.stats(),
        Promise.resolve(listLocalTransfers().length),
      ]);
      const tray = pdfTray.get().files;
      setStats({
        count: temp.count + tray.length,
        bytes: temp.bytes + tray.reduce((sum, file) => sum + file.size, 0),
        transfers,
      });
    } catch {
      setStats(null);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <div className="data-usage-row" style={{ alignItems: "center" }}>
      <div>
        <span>Temporary processing files</span>
        <div className="muted small">
          {stats
            ? `${stats.count} temporary file${stats.count === 1 ? "" : "s"} (${formatBytes(stats.bytes)}) · ${stats.transfers} active transfer${stats.transfers === 1 ? "" : "s"}`
            : "Unavailable in this browser"}
        </div>
        <div className="muted small">
          Kept only in this browser session memory, scoped to this browser, and
          expire automatically after 30 minutes. Never uploaded.
        </div>
      </div>
      <button
        type="button"
        className="button button-secondary button-small"
        onClick={() => setConfirm(true)}
        disabled={!stats || (stats.count === 0 && stats.transfers === 0)}
      >
        <Trash2 size={14} aria-hidden="true" />
        Clear temporary files
      </button>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={async () => {
          await webFiles.clear();
          pdfTray.clear();
          cleanupLocalTransfers();
          await refresh();
          notify("Temporary processing files cleared.");
        }}
        title="Clear temporary processing files?"
        description="Temporary input/output files and tool transfers for this browser will be removed. Download or save anything you want to keep first. This cannot be undone."
        confirmLabel="Clear temporary files"
      />
    </div>
  );
}
