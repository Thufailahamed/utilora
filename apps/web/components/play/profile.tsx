"use client";
import Link from "next/link";
import { useState } from "react";
import { Download, Trophy } from "lucide-react";
import type { Card } from "@/lib/play/games";
import { hasPlayApi, playApi } from "@/lib/play/api";
import { achievements, emptyProgress, summary } from "@/lib/play/progress";
import { getList, getProgress, useProgress, write } from "@/lib/play/store";
import { adopt, useAccount, type Profile } from "./service";

export function ProfileView({ all }: { all: Card[] }) {
  const progress = useProgress();
  const s = summary(progress);
  const categoryOf = (slug: string) =>
    all.find((g) => g.slug === slug)?.category;
  const badges = achievements(progress, categoryOf);
  const records = Object.entries(progress.games)
    .filter(([, g]) => g.plays)
    .sort((a, b) => b[1].plays - a[1].plays)
    .slice(0, 12);
  const mastery = [...new Set(all.map((g) => g.category))].map((id) => {
    const total = all.filter((g) => g.category === id);
    return {
      id,
      total: total.length,
      played: total.filter((g) => progress.games[g.slug]?.plays).length,
    };
  });

  function exportData() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            favorites: getList("play.favorites"),
            recent: getList("play.recent"),
            progress,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "zappykit-play-progress.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function reset() {
    if (!confirm("Erase your play history, favorites and progress here?"))
      return;
    write("play.favorites", []);
    write("play.recent", []);
    write("play.progress", emptyProgress);
  }

  return (
    <>
      <section className="pl-level">
        <span className="pl-level-badge">{s.level}</span>
        <div>
          <strong>Level {s.level}</strong>
          <progress
            value={s.xp - s.levelStart}
            max={s.levelEnd - s.levelStart}
            aria-label={`${s.xp} of ${s.levelEnd} experience points`}
          />
          <span className="pl-muted">
            {s.xp} XP. {s.levelEnd - s.xp} to level {s.level + 1}.
          </span>
        </div>
      </section>
      <div className="pl-stats">
        {(
          [
            [s.played, "games tried"],
            [s.plays, "sessions"],
            [s.wins, "wins"],
            [s.solved, "daily boards"],
            [s.days, "days played"],
          ] as const
        ).map(([n, label]) => (
          <div key={label}>
            <strong>{n}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>

      <section className="pl-section">
        <h2>Achievements</h2>
        <ul className="pl-badges">
          {badges.map((b) => (
            <li key={b.id} data-done={b.done}>
              <Trophy size={20} aria-hidden />
              <strong>{b.name}</strong>
              <span>{b.description}</span>
              <span className="pl-muted">
                {b.done ? "Earned" : `${b.value} of ${b.target}`}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="pl-section">
        <h2>Category mastery</h2>
        <ul className="pl-mastery">
          {mastery.map((m) => (
            <li key={m.id} data-cat={m.id}>
              <Link href={`/play/category/${m.id}`}>{m.id}</Link>
              <progress value={m.played} max={m.total} aria-label={m.id} />
              <span>
                {m.played}/{m.total}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {records.length > 0 && (
        <section className="pl-section">
          <h2>Your records</h2>
          <div className="pl-table" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Game</th>
                  <th>Sessions</th>
                  <th>Wins</th>
                  <th>Best score</th>
                </tr>
              </thead>
              <tbody>
                {records.map(([slug, g]) => (
                  <tr key={slug}>
                    <td>
                      <Link href={`/play/${slug}`}>
                        {all.find((x) => x.slug === slug)?.title ?? slug}
                      </Link>
                    </td>
                    <td>{g.plays}</td>
                    <td>{g.wins}</td>
                    <td>{g.best?.toLocaleString("en-US") ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <Account />

      <section className="pl-section">
        <h2>Your data</h2>
        <p className="pl-muted">
          Guest progress stays in this browser. Nothing is sent without a
          profile, apart from anonymous play counts.
        </p>
        <button type="button" className="pl-btn" onClick={exportData}>
          <Download size={16} aria-hidden /> Export
        </button>{" "}
        <button type="button" className="pl-btn" onClick={reset}>
          Erase from this device
        </button>
      </section>
    </>
  );
}

function Account() {
  const account = useAccount();
  const [nickname, setNickname] = useState("");
  const [key, setKey] = useState("");
  const [fresh, setFresh] = useState("");
  const [error, setError] = useState("");

  if (!hasPlayApi)
    return (
      <section className="pl-section">
        <h2>Online profile</h2>
        <p className="pl-muted">
          Cross-device sync and leaderboards are not switched on for this site.
          Everything else works without them.
        </p>
      </section>
    );

  const run = (work: () => Promise<void>) => async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await work();
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      setError(
        code === "UNKNOWN_KEY"
          ? "That key does not match a profile."
          : code === "INVALID_INPUT"
            ? "Use 3 to 20 letters, numbers or spaces for a name."
            : "The request failed. Try again.",
      );
    }
  };

  return (
    <section className="pl-section">
      <h2>Online profile</h2>
      {fresh && (
        <div className="pl-key" role="status">
          <p>
            <strong>Save this key now.</strong> It is the only way back into
            your profile on another device, and it is not shown again.
          </p>
          <code>{fresh}</code>
          <button
            type="button"
            className="pl-btn"
            onClick={() => navigator.clipboard.writeText(fresh)}
          >
            Copy key
          </button>
        </div>
      )}
      {account ? (
        <>
          <p>
            Signed in as <strong>{account.nickname}</strong>. Favorites and
            progress sync automatically.
          </p>
          <label className="pl-check">
            <input
              type="checkbox"
              checked={account.public}
              onChange={async (e) => {
                const value = e.target.checked;
                await playApi("/me", { public: value });
                adopt({ ...account, public: value });
              }}
            />
            Show my name on leaderboards
          </label>
          <p>
            <button
              type="button"
              className="pl-btn"
              onClick={async () => {
                await playApi("/signout", {});
                setFresh("");
                adopt(null);
              }}
            >
              Sign out
            </button>{" "}
            <button
              type="button"
              className="pl-btn"
              onClick={async () => {
                if (!confirm("Delete your online profile and scores?")) return;
                await playApi("/me/delete", {});
                setFresh("");
                adopt(null);
              }}
            >
              Delete profile
            </button>
          </p>
        </>
      ) : (
        <div className="pl-forms">
          <form
            onSubmit={run(async () => {
              const r = await playApi<{ key: string; nickname: string }>(
                "/players",
                { nickname },
              );
              setFresh(r.key);
              adopt({ nickname: r.nickname, public: true, data: {} });
              write("play.progress", getProgress());
            })}
          >
            <label>
              Public name
              <input
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                minLength={3}
                maxLength={20}
                required
              />
            </label>
            <button type="submit" className="pl-btn pl-primary">
              Create profile
            </button>
            <p className="pl-muted">
              No email or password. Do not use your real name.
            </p>
          </form>
          <form
            onSubmit={run(async () => {
              const profile = await playApi<Profile>("/session", { key });
              setKey("");
              adopt(profile);
            })}
          >
            <label>
              Profile key
              <input
                type="password"
                autoComplete="off"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                required
              />
            </label>
            <button type="submit" className="pl-btn">
              Sign in
            </button>
          </form>
        </div>
      )}
      <p role="alert">{error}</p>
    </section>
  );
}
