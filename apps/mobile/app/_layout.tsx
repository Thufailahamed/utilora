import { Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import { PreferencesProvider } from "../preferences";
import { useTheme } from "../theme";

function AppStack() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: "700" },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
        headerBackTitle: "Back",
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="tool/[id]" options={{ title: "Tool" }} />
    </Stack>
  );
}

export default function Layout() {
  return (
    <SQLiteProvider
      databaseName="utilora.db"
      onInit={async (db) => {
        await db.execAsync(`
          CREATE TABLE IF NOT EXISTS local_tools (
            id TEXT PRIMARY KEY,
            favorite INTEGER NOT NULL DEFAULT 0,
            recent INTEGER NOT NULL DEFAULT 0
          );
          CREATE TABLE IF NOT EXISTS preferences (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
          );
          CREATE TABLE IF NOT EXISTS saved_results (
            id TEXT PRIMARY KEY,
            tool_id TEXT NOT NULL,
            name TEXT NOT NULL,
            value TEXT NOT NULL,
            created_at INTEGER NOT NULL
          );
          CREATE TABLE IF NOT EXISTS collections (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            created_at INTEGER NOT NULL
          );
          CREATE TABLE IF NOT EXISTS collection_tools (
            collection_id TEXT NOT NULL,
            tool_id TEXT NOT NULL,
            added_at INTEGER NOT NULL,
            PRIMARY KEY (collection_id, tool_id)
          );
          PRAGMA user_version=3;
        `);
      }}
    >
      <PreferencesProvider>
        <AppStack />
      </PreferencesProvider>
    </SQLiteProvider>
  );
}
