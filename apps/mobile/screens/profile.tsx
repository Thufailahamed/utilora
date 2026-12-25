import { useCallback, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import * as Haptics from "expo-haptics";
import {
  ActionButton,
  Badge,
  Card,
  PageTitle,
  TabScreen,
} from "../components/ui";
import {
  clearWorkspaceData,
  getLocalCounts,
  type LocalCounts,
  mobileRegistry,
} from "../data";
import { usePreferences, type ThemePreference } from "../preferences";
import { useTheme } from "../theme";

const themeOptions: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export function ProfileScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const {
    theme,
    setTheme,
    saveRecentTools,
    rememberSearches,
    setSaveRecentTools,
    setRememberSearches,
  } = usePreferences();
  const [counts, setCounts] = useState<LocalCounts>({
    favorites: 0,
    recents: 0,
    saved: 0,
    collections: 0,
    searches: 0,
  });

  const refresh = useCallback(() => {
    void getLocalCounts(db).then(setCounts);
  }, [db]);
  useFocusEffect(refresh);

  function confirmClear(
    scope: "favorites" | "recents" | "saved" | "collections" | "all",
    title: string,
    description: string,
    confirmLabel: string,
  ) {
    Alert.alert(title, description, [
      { text: "Cancel", style: "cancel" },
      {
        text: confirmLabel,
        style: "destructive",
        onPress: () => {
          void clearWorkspaceData(db, scope).then(() => {
            refresh();
            void Haptics.notificationAsync(
              Haptics.NotificationFeedbackType.Success,
            );
          });
        },
      },
    ]);
  }

  async function updateTheme(value: ThemePreference) {
    await setTheme(value);
    void Haptics.selectionAsync();
  }

  async function updatePrivacy(
    setter: (value: boolean) => Promise<void>,
    value: boolean,
  ) {
    await setter(value);
    void Haptics.selectionAsync();
  }

  return (
    <TabScreen colors={colors}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <PageTitle
          eyebrow="Profile & settings"
          title="Your device, your settings."
          subtitle="Utilora is guest-first. These preferences and local data are stored in SQLite on this device."
          colors={colors}
          right={<Badge label="Guest" tone="accent" colors={colors} />}
        />

        <Card colors={colors} style={{ gap: 10 }}>
          <View style={styles.rowBetween}>
            <Text
              style={{ color: colors.text, fontWeight: "700", fontSize: 17 }}
            >
              Account
            </Text>
            <Badge label="Guest mode" tone="outline" colors={colors} />
          </View>
          <Text style={{ color: colors.muted, fontSize: 13.5, lineHeight: 20 }}>
            You are using Utilora without signing in. End-user accounts,
            passwords, social login and cloud sync are not configured in this
            build. Every published tool and this local workspace remain
            available as a guest.
          </Text>
        </Card>

        <Card colors={colors} style={{ gap: 12 }}>
          <Text style={{ color: colors.text, fontWeight: "700", fontSize: 17 }}>
            Appearance
          </Text>
          <View style={{ flexDirection: "row", gap: 7 }}>
            {themeOptions.map((option) => {
              const selected = theme === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => void updateTheme(option.value)}
                  style={({ pressed }) => ({
                    flex: 1,
                    minHeight: 44,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 12,
                    backgroundColor: selected
                      ? colors.control
                      : colors.background,
                    borderWidth: 1,
                    borderColor: selected ? colors.control : colors.border,
                    opacity: pressed ? 0.82 : 1,
                  })}
                >
                  <Text
                    style={{
                      color: selected ? colors.controlText : colors.text,
                      fontSize: 13.5,
                      fontWeight: "600",
                    }}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={{ color: colors.muted, fontSize: 12.5, lineHeight: 18 }}>
            Theme follows the system by default and persists across launches.
            Language is English (US) only in this build.
          </Text>
        </Card>

        <Card colors={colors} style={{ gap: 4 }}>
          <Text
            style={{
              color: colors.text,
              fontWeight: "700",
              fontSize: 17,
              marginBottom: 4,
            }}
          >
            Privacy
          </Text>
          <View style={styles.settingRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={{ color: colors.text, fontWeight: "600", fontSize: 14 }}
              >
                Save recent tools
              </Text>
              <Text
                style={{ color: colors.muted, fontSize: 12.5, lineHeight: 18 }}
              >
                Record tools you open locally. When off, new visits are not
                recorded; existing recents remain until cleared.
              </Text>
            </View>
            <Switch
              accessibilityLabel="Save recent tools"
              value={saveRecentTools}
              onValueChange={(value) =>
                void updatePrivacy(setSaveRecentTools, value)
              }
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor={saveRecentTools ? colors.accentInk : colors.surface}
            />
          </View>
          <View
            style={[
              styles.settingRow,
              { borderTopWidth: 1, borderTopColor: colors.border },
            ]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={{ color: colors.text, fontWeight: "600", fontSize: 14 }}
              >
                Remember recent searches
              </Text>
              <Text
                style={{ color: colors.muted, fontSize: 12.5, lineHeight: 18 }}
              >
                Keep up to eight recent searches on this device for quick repeat
                lookups.
              </Text>
            </View>
            <Switch
              accessibilityLabel="Remember recent searches"
              value={rememberSearches}
              onValueChange={(value) =>
                void updatePrivacy(setRememberSearches, value)
              }
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor={rememberSearches ? colors.accentInk : colors.surface}
            />
          </View>
        </Card>

        <Card colors={colors} style={{ gap: 12 }}>
          <View style={styles.rowBetween}>
            <Text
              style={{ color: colors.text, fontWeight: "700", fontSize: 17 }}
            >
              Local data
            </Text>
            <Badge label="On this device" tone="outline" colors={colors} />
          </View>
          <View style={styles.countGrid}>
            <CountTile
              label="Favorites"
              value={counts.favorites}
              colors={colors}
            />
            <CountTile
              label="Recent tools"
              value={counts.recents}
              colors={colors}
            />
            <CountTile
              label="Saved results"
              value={counts.saved}
              colors={colors}
            />
            <CountTile
              label="Collections"
              value={counts.collections}
              colors={colors}
            />
            <CountTile
              label="Recent searches"
              value={counts.searches}
              colors={colors}
            />
            <CountTile
              label="Offline tools"
              value={mobileRegistry.length}
              colors={colors}
            />
          </View>
          <View style={{ gap: 8 }}>
            <ActionButton
              label="Clear recent tools"
              variant="secondary"
              colors={colors}
              onPress={() =>
                confirmClear(
                  "recents",
                  "Clear recent tools?",
                  "This removes your recent-tool history on this device. Favorites and saved results are kept.",
                  "Clear history",
                )
              }
            />
            <ActionButton
              label="Clear favorites"
              variant="secondary"
              colors={colors}
              onPress={() =>
                confirmClear(
                  "favorites",
                  "Clear all favorites?",
                  "Every starred tool will be removed from this device. This cannot be undone.",
                  "Clear favorites",
                )
              }
            />
            <ActionButton
              label="Clear saved results"
              variant="secondary"
              colors={colors}
              onPress={() =>
                confirmClear(
                  "saved",
                  "Clear saved results?",
                  "All saved tool outputs on this device will be deleted. This cannot be undone.",
                  "Clear saved",
                )
              }
            />
            <ActionButton
              label="Clear collections"
              variant="secondary"
              colors={colors}
              onPress={() =>
                confirmClear(
                  "collections",
                  "Clear all collections?",
                  "All collections and their tool lists will be deleted. Tools remain available in Explore.",
                  "Clear collections",
                )
              }
            />
            <ActionButton
              label="Reset all local data"
              variant="danger"
              colors={colors}
              onPress={() =>
                confirmClear(
                  "all",
                  "Reset all local data?",
                  "Favorites, recents, saved results, collections and recent searches will be removed from this device. Theme and privacy preferences are kept.",
                  "Reset data",
                )
              }
            />
          </View>
        </Card>

        <Card colors={colors} style={{ gap: 8 }}>
          <Text style={{ color: colors.text, fontWeight: "700", fontSize: 17 }}>
            Help & about
          </Text>
          <Text style={{ color: colors.muted, fontSize: 13.5, lineHeight: 20 }}>
            Explore tools from the Explore tab, search by task or alias, open a
            tool, fill in its inputs and run it locally. Save results to keep
            them in Workspace, or star tools for quick access.
          </Text>
          <View style={styles.aboutRow}>
            <Text style={{ color: colors.muted, fontSize: 12.5 }}>
              Language
            </Text>
            <Text
              style={{ color: colors.text, fontSize: 12.5, fontWeight: "600" }}
            >
              English (US)
            </Text>
          </View>
          <View style={styles.aboutRow}>
            <Text style={{ color: colors.muted, fontSize: 12.5 }}>
              Notifications
            </Text>
            <Text
              style={{ color: colors.text, fontSize: 12.5, fontWeight: "600" }}
            >
              Not configured
            </Text>
          </View>
          <View style={styles.aboutRow}>
            <Text style={{ color: colors.muted, fontSize: 12.5 }}>
              Subscription
            </Text>
            <Text
              style={{ color: colors.text, fontSize: 12.5, fontWeight: "600" }}
            >
              Free guest plan
            </Text>
          </View>
          <View style={styles.aboutRow}>
            <Text style={{ color: colors.muted, fontSize: 12.5 }}>
              Cloud sync
            </Text>
            <Text
              style={{ color: colors.text, fontSize: 12.5, fontWeight: "600" }}
            >
              Not configured
            </Text>
          </View>
          <View style={[styles.aboutRow, { borderBottomWidth: 0 }]}>
            <Text style={{ color: colors.muted, fontSize: 12.5 }}>
              App version
            </Text>
            <Text
              style={{ color: colors.text, fontSize: 12.5, fontWeight: "600" }}
            >
              0.0.1 · Phase 1
            </Text>
          </View>
        </Card>
      </ScrollView>
    </TabScreen>
  );
}

function CountTile({
  label,
  value,
  colors,
}: {
  label: string;
  value: number;
  colors: ReturnType<typeof useTheme>["colors"];
}) {
  return (
    <View
      style={{
        width: "31.5%",
        flexGrow: 1,
        padding: 11,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.background,
        gap: 2,
      }}
    >
      <Text
        style={{
          color: colors.text,
          fontSize: 20,
          fontWeight: "700",
          letterSpacing: -0.5,
        }}
      >
        {value}
      </Text>
      <Text style={{ color: colors.muted, fontSize: 10.5 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 34,
    gap: 14,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    paddingVertical: 10,
  },
  countGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  aboutRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(128,128,128,0.18)",
  },
});
