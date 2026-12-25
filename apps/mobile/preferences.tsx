import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useColorScheme } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";

export type ThemePreference = "system" | "light" | "dark";

type PreferencesValue = {
  theme: ThemePreference;
  dark: boolean;
  saveRecentTools: boolean;
  rememberSearches: boolean;
  setTheme: (theme: ThemePreference) => Promise<void>;
  setSaveRecentTools: (value: boolean) => Promise<void>;
  setRememberSearches: (value: boolean) => Promise<void>;
};

const Preferences = createContext<PreferencesValue>({
  theme: "system",
  dark: false,
  saveRecentTools: true,
  rememberSearches: true,
  async setTheme() {},
  async setSaveRecentTools() {},
  async setRememberSearches() {},
});

async function writePreference(
  db: ReturnType<typeof useSQLiteContext>,
  key: string,
  value: string,
) {
  await db.runAsync(
    "INSERT INTO preferences(key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
    key,
    value,
  );
}

export function PreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const db = useSQLiteContext();
  const system = useColorScheme();
  const [theme, setThemeState] = useState<ThemePreference>("system");
  const [saveRecentTools, setSaveRecentState] = useState(true);
  const [rememberSearches, setRememberState] = useState(true);

  useEffect(() => {
    let active = true;
    void db
      .getAllAsync<{ key: string; value: string }>(
        "SELECT key, value FROM preferences",
      )
      .then((rows) => {
        if (!active) return;
        for (const row of rows) {
          if (row.key === "theme") {
            if (
              row.value === "dark" ||
              row.value === "light" ||
              row.value === "system"
            )
              setThemeState(row.value);
          }
          if (row.key === "save_recent_tools")
            setSaveRecentState(row.value !== "0");
          if (row.key === "remember_searches")
            setRememberState(row.value !== "0");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [db]);

  const setTheme = useCallback(
    async (value: ThemePreference) => {
      await writePreference(db, "theme", value);
      setThemeState(value);
    },
    [db],
  );

  const setSaveRecentTools = useCallback(
    async (value: boolean) => {
      await writePreference(db, "save_recent_tools", value ? "1" : "0");
      setSaveRecentState(value);
    },
    [db],
  );

  const setRememberSearches = useCallback(
    async (value: boolean) => {
      await writePreference(db, "remember_searches", value ? "1" : "0");
      setRememberState(value);
    },
    [db],
  );

  const dark = theme === "system" ? system === "dark" : theme === "dark";
  const value = useMemo(
    () => ({
      theme,
      dark,
      saveRecentTools,
      rememberSearches,
      setTheme,
      setSaveRecentTools,
      setRememberSearches,
    }),
    [
      theme,
      dark,
      saveRecentTools,
      rememberSearches,
      setTheme,
      setSaveRecentTools,
      setRememberSearches,
    ],
  );

  return (
    <Preferences.Provider value={value}>
      <StatusBar style={dark ? "light" : "dark"} />
      {children}
    </Preferences.Provider>
  );
}

export function usePreferences() {
  return useContext(Preferences);
}
