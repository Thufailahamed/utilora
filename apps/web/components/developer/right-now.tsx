"use client";

import { useCallback, useEffect, useState } from "react";
import { RotateCw } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { copyText } from "@/lib/clipboard";

/** Things a developer needs ten times a day. Press one to copy it. */
export function RightNow() {
  const { notify } = useToast();
  const [now, setNow] = useState(0);
  const [fresh, setFresh] = useState({ uuid: "", token: "" });

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  const renew = useCallback(() => {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    setFresh({
      uuid: crypto.randomUUID(),
      token: btoa(String.fromCharCode(...bytes))
        .replace(/\+/g, "-")
        .replace(/\//g, "_"),
    });
  }, []);
  useEffect(renew, [renew]);

  const copy = async (value: string, what: string) =>
    notify(
      (await copyText(value)) ? `${what} copied.` : "Copying was blocked.",
    );
  const seconds = Math.floor(now / 1000);
  const rows: [name: string, value: string][] = [
    [
      "ISO 8601",
      now ? new Date(seconds * 1000).toISOString().replace(".000", "") : "",
    ],
    ["UUID", fresh.uuid],
    ["Token, 192 bits", fresh.token],
  ];
  return (
    <div className="dv-now">
      <button
        type="button"
        className="dv-clock"
        onClick={() =>
          void copy(String(Math.floor(Date.now() / 1000)), "Unix time")
        }
      >
        <span aria-hidden="true">
          {[...(now ? String(seconds) : "0000000000")].map((digit, i) => (
            <b key={`${i}-${digit}`}>{digit}</b>
          ))}
        </span>
        <small>
          <span className="sr-only">Copy </span>Unix time
        </small>
      </button>
      <ul>
        {rows.map(([name, value]) => (
          <li key={name}>
            <button
              type="button"
              disabled={!value}
              onClick={() => void copy(value, name.split(",")[0]!)}
            >
              <small>{name}</small>
              <span>{value}</span>
            </button>
          </li>
        ))}
        <li>
          <button type="button" className="dv-renew" onClick={renew}>
            <RotateCw aria-hidden="true" /> New UUID and token
          </button>
        </li>
      </ul>
    </div>
  );
}
