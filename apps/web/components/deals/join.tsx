"use client";
import { useCallback, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { CopyButton } from "@/components/ui/copy-button";
import { dealsApi, messageFor } from "@/lib/deals/client";
import { HumanCheck } from "./human";

/** One ZappyKit profile serves Play and Deals. It needs no email or password. */
export function JoinDialog({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose(): void;
  onDone(): Promise<void>;
}) {
  const [mode, setMode] = useState<"new" | "key">("new");
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const close = useCallback(() => {
    setKey("");
    setError("");
    onClose();
  }, [onClose]);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      if (mode === "key") {
        await dealsApi("/profile/session", {
          key: String(form.get("key")).trim(),
        });
        await onDone();
        close();
      } else {
        const made = await dealsApi<{ key: string }>("/member/join", {
          nickname: String(form.get("nickname")).trim(),
          token:
            (form.get("cf-turnstile-response") as string | null) ?? undefined,
        });
        setKey(made.key);
        await onDone();
      }
    } catch (e) {
      const text = messageFor(e);
      setError(
        mode === "new" && text.startsWith("Check the fields")
          ? "Use 3 to 20 letters, numbers or spaces."
          : mode === "key" && text.startsWith("Check the fields")
            ? "That is not a complete key."
            : text,
      );
    }
    setBusy(false);
  }
  return (
    <Dialog
      open={open}
      onClose={close}
      size="small"
      title={
        key
          ? "Save your key"
          : mode === "new"
            ? "Make a profile"
            : "Sign in with your key"
      }
      description={
        key
          ? "This key is the only way back into your profile on another device. It is not shown again."
          : "Saving, alerts and votes need a profile. A name is enough; no email or password."
      }
    >
      {key ? (
        <div className="dl-stack">
          <code className="dl-key">{key}</code>
          <div className="dl-row">
            <CopyButton
              text={key}
              label="Copy key"
              className="button button-secondary"
            />
            <button
              type="button"
              className="button button-primary"
              onClick={close}
            >
              I saved it
            </button>
          </div>
        </div>
      ) : (
        <form className="dl-stack" onSubmit={submit}>
          {mode === "new" ? (
            <label className="field">
              <span className="field-label">Name shown with your comments</span>
              <input
                name="nickname"
                required
                minLength={3}
                maxLength={20}
                autoComplete="nickname"
                data-autofocus
              />
            </label>
          ) : (
            <label className="field">
              <span className="field-label">Profile key</span>
              <input
                name="key"
                type="password"
                required
                autoComplete="off"
                data-autofocus
              />
            </label>
          )}
          {mode === "new" && <HumanCheck />}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="dl-row">
            <button className="button button-primary" disabled={busy}>
              {mode === "new" ? "Make profile" : "Sign in"}
            </button>
            <button
              type="button"
              className="button button-ghost"
              onClick={() => {
                setError("");
                setMode(mode === "new" ? "key" : "new");
              }}
            >
              {mode === "new" ? "I have a key" : "Make a new profile"}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
