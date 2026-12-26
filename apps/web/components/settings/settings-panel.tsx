"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Bell,
  Database,
  Info,
  KeyRound,
  Languages,
  LifeBuoy,
  Monitor,
  Moon,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  UserRound,
  WifiOff,
} from "lucide-react";
import { AdPreferences } from "@/components/ads/ad-preferences";
import { TemporaryFilesSetting } from "@/components/settings/temporary-files-setting";
import { BrowserCapabilitiesSetting } from "@/components/settings/browser-capabilities";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import {
  clearLocalWorkspaceData,
  clearRecentSearches,
  clearRecents,
  defaultSettings,
  notifyStoreChanged,
  readCollections,
  readDownloads,
  readFavorites,
  readProjects,
  readRecentSearches,
  readRecents,
  readSettings,
  readWorkflowRuns,
  readWorkflows,
  updateSettings,
  useHydrated,
  useLocalValue,
  type UtiloraSettings,
} from "@/lib/local-store";
import {
  clearLocalFiles,
  clearSavedItems,
  clearWorkspaceData,
  listLocalFiles,
  listSavedItems,
} from "@/lib/workspace-db";

type ThemePreference = "system" | "light" | "dark";
type PendingAction = {
  title: string;
  description: string;
  confirmLabel: string;
  action: () => Promise<void> | void;
} | null;

function readThemePreference(): ThemePreference {
  try {
    const value = window.localStorage.getItem("utilora.theme");
    return value === "dark" || value === "light" ? value : "system";
  } catch {
    return "system";
  }
}

const settingsNav = [
  ["appearance", "Appearance"],
  ["language", "Language"],
  ["notifications", "Notifications"],
  ["privacy", "Privacy"],
  ["advertising", "Advertising"],
  ["storage", "Local storage"],
  ["offline", "Offline tools"],
  ["capabilities", "Capabilities"],
  ["account", "Account"],
  ["security", "Security"],
  ["subscription", "Subscription"],
  ["help", "Help & about"],
] as const;

function SettingsSection({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section
      className="workspace-panel settings-section"
      id={`settings-${id}`}
      aria-labelledby={`settings-${id}-title`}
    >
      <h2 id={`settings-${id}-title`}>{title}</h2>
      <p>{description}</p>
      <div className="settings-section-body">{children}</div>
    </section>
  );
}

function SettingRow({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="setting-row">
      <div className="setting-row-copy">
        <strong>{title}</strong>
        <span>{description}</span>
      </div>
      <div className="setting-row-control">{children}</div>
    </div>
  );
}

export function SettingsPanel({ showNav = true }: { showNav?: boolean }) {
  const hydrated = useHydrated();
  const storedSettings = useLocalValue<UtiloraSettings>(
    readSettings,
    defaultSettings,
  );
  const settings = hydrated ? storedSettings : defaultSettings;
  const themePreference = useLocalValue<ThemePreference>(
    readThemePreference,
    "system",
  );
  const favorites = useLocalValue(readFavorites, []);
  const recents = useLocalValue(readRecents, []);
  const recentSearches = useLocalValue(readRecentSearches, []);
  const collections = useLocalValue(readCollections, []);
  const projects = useLocalValue(readProjects, []);
  const downloads = useLocalValue(readDownloads, []);
  const workflows = useLocalValue(readWorkflows, []);
  const workflowRuns = useLocalValue(readWorkflowRuns, []);
  const [counts, setCounts] = useState<{ items: number; files: number } | null>(
    null,
  );
  const [cacheState, setCacheState] = useState<
    "checking" | "active" | "inactive" | "unsupported"
  >("checking");
  const [cachedCount, setCachedCount] = useState(0);
  const [cacheRefresh, setCacheRefresh] = useState(0);
  const [pending, setPending] = useState<PendingAction>(null);
  const { notify } = useToast();

  const refreshCounts = useCallback(async () => {
    try {
      const [items, files] = await Promise.all([
        listSavedItems(),
        listLocalFiles(),
      ]);
      setCounts({ items: items.length, files: files.length });
    } catch {
      setCounts(null);
    }
  }, []);

  useEffect(() => {
    void refreshCounts();
    const onChange = () => void refreshCounts();
    window.addEventListener("utilora:store", onChange);
    window.addEventListener("focus", onChange);
    return () => {
      window.removeEventListener("utilora:store", onChange);
      window.removeEventListener("focus", onChange);
    };
  }, [refreshCounts]);

  useEffect(() => {
    function applyTheme() {
      const preference = readThemePreference();
      const dark =
        preference === "system"
          ? window.matchMedia("(prefers-color-scheme: dark)").matches
          : preference === "dark";
      document.documentElement.dataset.theme = dark ? "dark" : "light";
    }
    applyTheme();
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (readThemePreference() === "system") applyTheme();
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [themePreference]);

  useEffect(() => {
    let active = true;
    async function loadCache() {
      if (!("serviceWorker" in navigator)) {
        if (active) setCacheState("unsupported");
        return;
      }
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        let count = 0;
        if ("caches" in window) {
          for (const key of await caches.keys()) {
            if (!key.startsWith("utilora-")) continue;
            const cache = await caches.open(key);
            count += (await cache.keys()).length;
          }
        }
        if (!active) return;
        setCachedCount(count);
        setCacheState(registration?.active ? "active" : "inactive");
      } catch {
        if (active) setCacheState("unsupported");
      }
    }
    void loadCache();
    return () => {
      active = false;
    };
  }, [cacheRefresh]);

  function setThemePreference(value: ThemePreference) {
    try {
      if (value === "system") window.localStorage.removeItem("utilora.theme");
      else window.localStorage.setItem("utilora.theme", value);
    } catch {
      // Ignore unavailable storage.
    }
    const dark =
      value === "system"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
        : value === "dark";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    notifyStoreChanged("theme");
    notify(
      value === "system"
        ? "Theme now follows your system setting."
        : `Theme set to ${value}.`,
    );
  }

  function toggleSetting(key: keyof UtiloraSettings, label: string) {
    const next = !settings[key];
    updateSettings({ [key]: next });
    notify(`${label} ${next ? "enabled" : "disabled"}.`);
  }

  async function clearOfflineCache() {
    if (!("caches" in window)) return;
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key.startsWith("utilora-public-"))
        .map((key) => caches.delete(key)),
    );
    setCacheRefresh((value) => value + 1);
    notify("Offline page cache cleared.");
  }

  async function refreshOfflineCache() {
    if (cacheState !== "active") {
      notify(
        "Offline caching activates after the production service worker is installed.",
        "info",
      );
      return;
    }
    const registration = await navigator.serviceWorker.getRegistration();
    await registration?.update();
    setCacheRefresh((value) => value + 1);
    notify("Offline cache refresh requested.");
  }

  const storageRows = [
    ["Favorites", favorites.length],
    ["Recent tools", recents.length],
    ["Recent searches", recentSearches.length],
    ["Saved calculations", counts?.items ?? null],
    ["Saved files", counts?.files ?? null],
    ["Collections", collections.length],
    ["Projects", projects.length],
    ["Downloads history", downloads.length],
    ["Saved workflows", workflows.length],
    ["Workflow runs", workflowRuns.length],
  ] as const;

  return (
    <>
      <div className={showNav ? "settings-layout" : undefined}>
        {showNav && (
          <nav className="settings-nav" aria-label="Settings sections">
            {settingsNav.map(([id, label]) => (
              <a key={id} href={`#settings-${id}`}>
                {label}
              </a>
            ))}
          </nav>
        )}
        <div className="stack">
          <SettingsSection
            id="appearance"
            title="Appearance"
            description="Choose how ZappyKit looks. Your choice is saved on this device."
          >
            <SettingRow
              title="Theme"
              description="Follow your system preference or keep ZappyKit light or dark."
            >
              <div className="theme-choice" role="group" aria-label="Theme">
                {(
                  [
                    ["system", "System", Monitor],
                    ["light", "Light", Sun],
                    ["dark", "Dark", Moon],
                  ] as const
                ).map(([value, label, Icon]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={themePreference === value}
                    onClick={() => setThemePreference(value)}
                  >
                    <Icon size={14} aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>
            </SettingRow>
            <SettingRow
              title="Reduce motion"
              description="Minimize decorative letter and signature animations across the site."
            >
              <button
                type="button"
                role="switch"
                className="switch"
                aria-checked={settings.reduceMotion}
                aria-label="Reduce motion"
                onClick={() => toggleSetting("reduceMotion", "Reduce motion")}
              />
            </SettingRow>
          </SettingsSection>

          <SettingsSection
            id="language"
            title="Language"
            description="Interface language and regional formatting."
          >
            <SettingRow
              title="Interface language"
              description="English is the only translated interface available in this build. More languages will appear here only after translations are complete."
            >
              <span className="badge badge-neutral">
                <Languages size={13} aria-hidden="true" />
                English (US)
              </span>
            </SettingRow>
          </SettingsSection>

          <SettingsSection
            id="notifications"
            title="Notifications"
            description="Notifications are not configured in this build."
          >
            <SettingRow
              title="Email and browser notifications"
              description="ZappyKit does not send notifications, reminders or marketing messages. There is no notification provider configured, so there are no switches to enable."
            >
              <span className="badge badge-outline">
                <Bell size={13} aria-hidden="true" />
                Not configured
              </span>
            </SettingRow>
          </SettingsSection>

          <SettingsSection
            id="privacy"
            title="Privacy"
            description="Control what is remembered locally. These choices take effect immediately."
          >
            <SettingRow
              title="Save recent tools"
              description="Keep a local list of tools you open. When off, new tool visits are not recorded. Existing recents stay until you clear them."
            >
              <button
                type="button"
                role="switch"
                className="switch"
                aria-checked={settings.saveRecentTools}
                aria-label="Save recent tools"
                onClick={() => toggleSetting("saveRecentTools", "Recent tools")}
              />
            </SettingRow>
            <SettingRow
              title="Remember recent searches"
              description="Keep the last eight searches on this device to make them easy to repeat."
            >
              <button
                type="button"
                role="switch"
                className="switch"
                aria-checked={settings.rememberSearches}
                aria-label="Remember recent searches"
                onClick={() =>
                  toggleSetting("rememberSearches", "Search history")
                }
              />
            </SettingRow>
            <SettingRow
              title="Clear search history"
              description="Remove the searches remembered on this device."
            >
              <button
                type="button"
                className="button button-secondary button-small"
                disabled={recentSearches.length === 0}
                onClick={() =>
                  setPending({
                    title: "Clear recent searches?",
                    description:
                      "This removes your locally stored search history. Favorites and saved work are not affected.",
                    confirmLabel: "Clear searches",
                    action: () => {
                      clearRecentSearches();
                      notify("Recent searches cleared.");
                    },
                  })
                }
              >
                Clear searches
              </button>
            </SettingRow>
          </SettingsSection>

          <SettingsSection
            id="advertising"
            title="Advertising"
            description="Optional ads are controlled separately from tool features and never affect tool execution."
          >
            <AdPreferences />
          </SettingsSection>

          <SettingsSection
            id="storage"
            title="Local storage & data"
            description="This is what ZappyKit currently stores in this browser. Nothing here is synced to a server."
          >
            <div className="data-usage-list">
              {storageRows.map(([label, value]) => (
                <div className="data-usage-row" key={label}>
                  <span>{label}</span>
                  <strong>{value === null ? "—" : value}</strong>
                </div>
              ))}
            </div>
            <TemporaryFilesSetting />
            <div className="row" style={{ marginTop: 16 }}>
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={() =>
                  setPending({
                    title: "Clear saved calculations?",
                    description:
                      "All saved tool results in this browser will be deleted. This cannot be undone.",
                    confirmLabel: "Clear saved calculations",
                    action: async () => {
                      await clearSavedItems();
                      await refreshCounts();
                      notify("Saved calculations cleared.");
                    },
                  })
                }
              >
                <Trash2 size={14} aria-hidden="true" />
                Clear saved calculations
              </button>
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={() =>
                  setPending({
                    title: "Clear local files?",
                    description:
                      "All files saved in the local ZappyKit file library will be deleted from this browser. This cannot be undone.",
                    confirmLabel: "Clear local files",
                    action: async () => {
                      await clearLocalFiles();
                      await refreshCounts();
                      notify("Local files cleared.");
                    },
                  })
                }
              >
                <Trash2 size={14} aria-hidden="true" />
                Clear local files
              </button>
              <button
                type="button"
                className="button button-outline-danger button-small"
                onClick={() =>
                  setPending({
                    title: "Reset local workspace data?",
                    description:
                      "This removes favorites, recents, search history, collections, projects, saved calculations, local files, download history and workflow history from this browser. Theme and privacy preferences are kept.",
                    confirmLabel: "Reset local data",
                    action: async () => {
                      await clearWorkspaceData();
                      clearLocalWorkspaceData();
                      clearRecents();
                      await refreshCounts();
                      notify("Local workspace data reset.");
                    },
                  })
                }
              >
                <Database size={14} aria-hidden="true" />
                Reset local workspace data
              </button>
            </div>
          </SettingsSection>

          <SettingsSection
            id="offline"
            title="Offline tools"
            description="Visited public tool and category pages can reopen offline after the production service worker has cached them. Private workspace pages are not cached."
          >
            <SettingRow
              title="Offline cache status"
              description={
                cacheState === "active"
                  ? `Service worker active · ${cachedCount} cached ${cachedCount === 1 ? "entry" : "entries"} on this device.`
                  : cacheState === "inactive"
                    ? "Service worker not yet active. Reload once in a production build to install it."
                    : cacheState === "unsupported"
                      ? "Offline caching is not supported in this browser context."
                      : "Checking offline cache status…"
              }
            >
              <div className="row">
                <button
                  type="button"
                  className="button button-secondary button-small"
                  onClick={() => void refreshOfflineCache()}
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  Refresh
                </button>
                <button
                  type="button"
                  className="button button-ghost button-small"
                  onClick={() => void clearOfflineCache()}
                >
                  Clear cache
                </button>
              </div>
            </SettingRow>
          </SettingsSection>

          <SettingsSection
            id="account"
            title="Account"
            description="ZappyKit is guest-first. End-user accounts are not configured on this deployment."
          >
            <SettingRow
              title="Account status"
              description="You can use every published browser tool, favorites and the local workspace without registering. Account sign-in will only be enabled when authentication is actually configured."
            >
              <Link
                href="/account"
                className="button button-secondary button-small"
              >
                <UserRound size={14} aria-hidden="true" />
                View account status
              </Link>
            </SettingRow>
          </SettingsSection>

          <SettingsSection
            id="security"
            title="Security"
            description="Local data and API credentials are separated."
          >
            <SettingRow
              title="Browser sessions and keys"
              description="There is no signed-in web session to manage. API keys used in the playground stay only in that form and are never placed in URLs or browser storage by ZappyKit."
            >
              <Link
                href="/account/security"
                className="button button-ghost button-small"
              >
                <KeyRound size={14} aria-hidden="true" />
                Security details
              </Link>
            </SettingRow>
          </SettingsSection>

          <SettingsSection
            id="capabilities"
            title="Browser processing capabilities"
            description="Detected in this browser now using feature checks. ZappyKit uses these signals for local-first routing and graceful fallbacks."
          >
            <BrowserCapabilitiesSetting />
          </SettingsSection>

          <SettingsSection
            id="subscription"
            title="Subscription"
            description="No paid plan or payment provider is active."
          >
            <SettingRow
              title="Current plan"
              description="You are using the free guest plan. Paid foundations are described on the pricing page, and no purchase button is enabled."
            >
              <Link
                href="/pricing"
                className="button button-secondary button-small"
              >
                <Receipt size={14} aria-hidden="true" />
                View plans
              </Link>
            </SettingRow>
          </SettingsSection>

          <SettingsSection
            id="help"
            title="Help & about"
            description="Get support or learn how ZappyKit is put together."
          >
            <div className="row">
              <Link
                href="/help"
                className="button button-secondary button-small"
              >
                <LifeBuoy size={14} aria-hidden="true" />
                Help centre
              </Link>
              <Link
                href="/faq"
                className="button button-secondary button-small"
              >
                FAQ
              </Link>
              <Link href="/about" className="button button-ghost button-small">
                <Info size={14} aria-hidden="true" />
                About ZappyKit
              </Link>
              <Link href="/status" className="button button-ghost button-small">
                <ShieldCheck size={14} aria-hidden="true" />
                Service status
              </Link>
              <Link href="/mobile" className="button button-ghost button-small">
                <WifiOff size={14} aria-hidden="true" />
                Mobile app status
              </Link>
            </div>
          </SettingsSection>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pending)}
        onClose={() => setPending(null)}
        onConfirm={async () => {
          if (pending) await pending.action();
        }}
        title={pending?.title ?? ""}
        description={pending?.description ?? ""}
        confirmLabel={pending?.confirmLabel ?? "Confirm"}
      />
    </>
  );
}
