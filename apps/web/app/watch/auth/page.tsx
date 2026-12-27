"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogIn, UserPlus, LogOut, Globe, CheckCircle2 } from "lucide-react";

interface UserProfile {
  id: string;
  email: string;
  username: string;
  display_name: string;
  role: string;
  preferred_country: string;
  preferred_language: string;
}

function getAnonymousLibraryItems() {
  try {
    const raw = localStorage.getItem("utilora_library");
    if (!raw) return [];
    const obj = JSON.parse(raw) as Record<
      string,
      {
        titleId: string;
        status: string;
        personalRating?: number;
        personalNotes?: string;
      }
    >;
    return Object.values(obj);
  } catch {
    return [];
  }
}

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [user, setUser] = useState<UserProfile | null>(null);
  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [country, setCountry] = useState("US");
  const [language, setLanguage] = useState("en");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d: { user: UserProfile | null }) => {
        if (d.user) {
          setUser(d.user);
          setCountry(d.user.preferred_country);
          setLanguage(d.user.preferred_language);
        }
      });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      const anonymousItems = getAnonymousLibraryItems();
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { identifier, password, anonymousItems }
          : {
              email,
              username,
              displayName,
              password,
              preferredCountry: country,
              preferredLanguage: language,
              anonymousItems,
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Authentication failed.");
        return;
      }

      setUser(data.user);
      if (data.migratedCount > 0) {
        localStorage.removeItem("utilora_library");
        setNotice(
          `Signed in and migrated ${data.migratedCount} watchlist items to your account.`,
        );
      } else {
        setNotice("Signed in successfully.");
      }
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setNotice("Signed out.");
    router.refresh();
  }

  async function handleSavePrefs(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        preferredCountry: country,
        preferredLanguage: language,
      }),
    });
    if (res.ok) {
      const d = await res.json();
      setUser(d.user);
      setNotice("Preferences saved.");
    }
  }

  if (user) {
    return (
      <div className="mx-auto max-w-lg space-y-6 rounded-2xl border border-white/10 bg-[#111116] p-8">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-amber-400">
              ZappyKit Account
            </span>
            <h1 className="mt-1 font-serif text-2xl font-bold text-white">
              {user.display_name}
            </h1>
            <p className="text-xs text-zinc-400">
              @{user.username} · {user.email} · Role: {user.role}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/10"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>

        {notice ? (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-400/10 p-3 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        ) : null}

        <form
          onSubmit={handleSavePrefs}
          className="space-y-4 border-t border-white/10 pt-5"
        >
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Globe className="h-4 w-4 text-amber-400" /> Regional & Language
            Preferences
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-zinc-400">
                Streaming Country
              </label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white"
              >
                <option value="US">United States (US)</option>
                <option value="LK">Sri Lanka (LK)</option>
                <option value="IN">India (IN)</option>
                <option value="GB">United Kingdom (GB)</option>
                <option value="JP">Japan (JP)</option>
                <option value="CA">Canada (CA)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">
                Preferred Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white"
              >
                <option value="en">English</option>
                <option value="si">Sinhala</option>
                <option value="ta">Tamil</option>
                <option value="ml">Malayalam</option>
                <option value="hi">Hindi</option>
                <option value="ko">Korean</option>
                <option value="ja">Japanese</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-300"
          >
            Save Preferences
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-6 rounded-2xl border border-white/10 bg-[#111116] p-8">
      <div className="flex gap-2 rounded-lg bg-zinc-950 p-1">
        <button
          type="button"
          onClick={() => setMode("login")}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition ${
            mode === "login"
              ? "bg-amber-400 text-zinc-950"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <LogIn className="h-3.5 w-3.5" /> Sign In
        </button>
        <button
          type="button"
          onClick={() => setMode("register")}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition ${
            mode === "register"
              ? "bg-amber-400 text-zinc-950"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          <UserPlus className="h-3.5 w-3.5" /> Create Account
        </button>
      </div>

      <div>
        <h1 className="font-serif text-2xl font-bold text-white">
          {mode === "login"
            ? "Welcome back to ZappyKit Watch"
            : "Create your ZappyKit account"}
        </h1>
        <p className="mt-1 text-xs text-zinc-400">
          Sync your watchlist, episode progress, and ratings across devices. Any
          local watchlist items will migrate automatically.
        </p>
      </div>

      {error ? (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "login" ? (
          <div>
            <label className="mb-1 block text-xs text-zinc-300">
              Email or Username
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>
        ) : (
          <>
            <div>
              <label className="mb-1 block text-xs text-zinc-300">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-300">
                Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-300">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
          </>
        )}

        <div>
          <label className="mb-1 block text-xs text-zinc-300">
            Password (min 6 chars)
          </label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-amber-400 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-amber-300 disabled:opacity-50"
        >
          {loading
            ? "Please wait..."
            : mode === "login"
              ? "Sign In & Sync Library"
              : "Create Account & Migrate Watchlist"}
        </button>
      </form>
    </div>
  );
}
