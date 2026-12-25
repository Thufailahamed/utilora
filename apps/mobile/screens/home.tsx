import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import * as Haptics from "expo-haptics";
import {
  editorialCollections,
  getTool,
  getToolsForCollection,
  productCategories,
  type RegisteredTool,
} from "@utilora/tool-registry";
import {
  ActionButton,
  Badge,
  BrandHeader,
  Card,
  EmptyState,
  SectionHeader,
  TabScreen,
  ToolRow,
  categoryGlyphs,
  tierInk,
} from "../components/ui";
import {
  getLocalTools,
  getLocalCounts,
  toggleFavoriteState,
  mobileRegistry,
} from "../data";
import { useTheme } from "../theme";

const editorialToolIds = [
  "percentage_calculator",
  "json_formatter",
  "qr_generator",
  "image_inspector",
];

export function HomeScreen() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { colors, tones } = useTheme();
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recents, setRecents] = useState<string[]>([]);
  const [counts, setCounts] = useState({
    favorites: 0,
    recents: 0,
    saved: 0,
    collections: 0,
    searches: 0,
  });

  const refresh = useCallback(() => {
    void Promise.all([getLocalTools(db), getLocalCounts(db)]).then(
      ([tools, localCounts]) => {
        setFavorites(tools.favorites);
        setRecents(tools.recents);
        setCounts(localCounts);
      },
    );
  }, [db]);

  useFocusEffect(refresh);

  const recentTools = recents
    .map((id) => getTool(id))
    .filter((tool): tool is RegisteredTool => Boolean(tool))
    .slice(0, 3);
  const favoriteTools = favorites
    .map((id) => getTool(id))
    .filter((tool): tool is RegisteredTool => Boolean(tool))
    .slice(0, 3);
  const picks = editorialToolIds
    .map((id) => getTool(id))
    .filter((tool): tool is RegisteredTool => Boolean(tool));
  const liveCategories = productCategories.filter(
    (category) => category.published,
  );
  const collections = editorialCollections.slice(0, 4);

  async function toggleFavorite(tool: RegisteredTool) {
    await toggleFavoriteState(db, tool.id);
    void Haptics.selectionAsync();
    refresh();
  }

  function openTool(tool: RegisteredTool) {
    router.push({ pathname: "/tool/[id]", params: { id: tool.id } });
  }

  return (
    <TabScreen colors={colors}>
      <BrandHeader
        colors={colors}
        subtitle="Guest workspace · local first"
        right={<Badge label="Guest" tone="accent" colors={colors} />}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ gap: 11 }}>
          <Text
            accessibilityRole="header"
            style={{
              color: colors.text,
              fontSize: 31,
              lineHeight: 34,
              fontWeight: "700",
              letterSpacing: -1.3,
            }}
          >
            Everything you need, one tap away.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Search tools"
            onPress={() => router.push("/search")}
            style={({ pressed }) => ({
              minHeight: 54,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface,
              paddingHorizontal: 15,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Text style={{ color: colors.muted, fontSize: 15 }}>
              Search {mobileRegistry.length} tools, tasks or aliases…
            </Text>
            <Text style={{ color: colors.muted, fontSize: 17 }}>⌕</Text>
          </Pressable>

          <View style={styles.quickRow}>
            <QuickTile
              label="Favorites"
              value={counts.favorites}
              hint="Starred tools"
              colors={colors}
              onPress={() => router.push("/workspace")}
            />
            <QuickTile
              label="Offline"
              value={mobileRegistry.length}
              hint="Local tools"
              colors={colors}
              onPress={() =>
                router.push({
                  pathname: "/explore",
                  params: { filter: "offline" },
                })
              }
            />
            <QuickTile
              label="Workspace"
              value={counts.saved + counts.collections}
              hint="Saved items"
              colors={colors}
              onPress={() => router.push("/workspace")}
            />
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <SectionHeader
            title="Recently used"
            colors={colors}
            actionLabel={recents.length ? "Workspace" : undefined}
            onAction={
              recents.length ? () => router.push("/workspace") : undefined
            }
          />
          {recentTools.length > 0 ? (
            <View style={{ gap: 8 }}>
              {recentTools.map((tool) => (
                <ToolRow
                  key={tool.id}
                  tool={tool}
                  colors={colors}
                  tones={tones}
                  onPress={() => openTool(tool)}
                  favorite={favorites.includes(tool.id)}
                  onToggleFavorite={() => void toggleFavorite(tool)}
                />
              ))}
            </View>
          ) : (
            <EmptyState
              compact
              title="No recent tools yet"
              description="Tools you open appear here on this device. You can pause recent recording in Profile."
              colors={colors}
            />
          )}
        </View>

        {favoriteTools.length > 0 && (
          <View style={{ gap: 10 }}>
            <SectionHeader
              title="Favorites"
              colors={colors}
              actionLabel="See all"
              onAction={() => router.push("/workspace")}
            />
            <View style={{ gap: 8 }}>
              {favoriteTools.map((tool) => (
                <ToolRow
                  key={tool.id}
                  tool={tool}
                  colors={colors}
                  tones={tones}
                  onPress={() => openTool(tool)}
                  favorite
                  onToggleFavorite={() => void toggleFavorite(tool)}
                />
              ))}
            </View>
          </View>
        )}

        <View style={{ gap: 10 }}>
          <SectionHeader
            title="Editor’s picks"
            note="A curated editorial selection from the published registry — not a usage ranking."
            colors={colors}
          />
          <View style={{ gap: 8 }}>
            {picks.map((tool) => (
              <ToolRow
                key={tool.id}
                tool={tool}
                colors={colors}
                tones={tones}
                onPress={() => openTool(tool)}
                favorite={favorites.includes(tool.id)}
                onToggleFavorite={() => void toggleFavorite(tool)}
              />
            ))}
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <SectionHeader
            title="Categories"
            colors={colors}
            actionLabel="Explore"
            onAction={() => router.push("/explore")}
          />
          <View style={styles.categoryGrid}>
            {liveCategories.map((category) => {
              const count = mobileRegistry.filter(
                (tool) => tool.category === category.id,
              ).length;
              const tone = tones[category.id] ?? "#242424";
              return (
                <Pressable
                  key={category.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${category.name}, ${count} ${count === 1 ? "tool" : "tools"}`}
                  onPress={() =>
                    router.push({
                      pathname: "/explore",
                      params: { category: category.id },
                    })
                  }
                  style={({ pressed }) => ({
                    width: "48%",
                    flexGrow: 1,
                    minHeight: 72,
                    padding: 12,
                    borderRadius: 17,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.surface,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                    opacity: pressed ? 0.82 : 1,
                  })}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 11,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: tone,
                    }}
                  >
                    <Text
                      style={{
                        color: tierInk(tone),
                        fontWeight: "800",
                        fontSize: 11.5,
                      }}
                    >
                      {categoryGlyphs[category.id] ??
                        category.name.slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      style={{
                        color: colors.text,
                        fontWeight: "700",
                        fontSize: 14,
                      }}
                    >
                      {category.name}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                      {count} {count === 1 ? "tool" : "tools"}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <SectionHeader title="Collections" colors={colors} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 10, paddingRight: 6 }}
          >
            {collections.map((collection) => {
              const count = getToolsForCollection(collection.slug).length;
              return (
                <Pressable
                  key={collection.slug}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname: "/explore",
                      params: { collection: collection.slug },
                    })
                  }
                  style={({ pressed }) => ({
                    width: 218,
                    padding: 15,
                    borderRadius: 19,
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                    gap: 5,
                    opacity: pressed ? 0.82 : 1,
                  })}
                >
                  <Text style={[styles.eyebrow, { color: colors.muted }]}>
                    {collection.label}
                  </Text>
                  <Text
                    style={{
                      color: colors.text,
                      fontWeight: "700",
                      fontSize: 16,
                    }}
                  >
                    {collection.name}
                  </Text>
                  <Text
                    numberOfLines={2}
                    style={{
                      color: colors.muted,
                      fontSize: 12.5,
                      lineHeight: 17,
                    }}
                  >
                    {collection.description}
                  </Text>
                  <Text
                    style={{
                      color: colors.muted,
                      fontSize: 11.5,
                      marginTop: 4,
                    }}
                  >
                    {count} {count === 1 ? "tool" : "tools"} →
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <Card colors={colors} style={{ gap: 10 }}>
          <Text style={[styles.eyebrow, { color: colors.muted }]}>
            Offline & workspace
          </Text>
          <Text style={{ color: colors.text, fontWeight: "700", fontSize: 18 }}>
            Your tools work on this device.
          </Text>
          <Text style={{ color: colors.muted, fontSize: 13.5, lineHeight: 20 }}>
            All {mobileRegistry.length} published tools execute locally in the
            app. Favorites, recents, saved results and collections stay in local
            SQLite. No account or network connection is required for local
            tools.
          </Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <ActionButton
              label="Open workspace"
              onPress={() => router.push("/workspace")}
              colors={colors}
              style={{ flex: 1 }}
            />
            <ActionButton
              label="Profile"
              onPress={() => router.push("/profile")}
              colors={colors}
              variant="secondary"
              style={{ flex: 1 }}
            />
          </View>
        </Card>
      </ScrollView>
    </TabScreen>
  );
}

function QuickTile({
  label,
  value,
  hint,
  colors,
  onPress,
}: {
  label: string;
  value: number;
  hint: string;
  colors: ReturnType<typeof useTheme>["colors"];
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value} ${hint}`}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minWidth: 0,
        padding: 12,
        minHeight: 94,
        borderRadius: 17,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        justifyContent: "space-between",
        opacity: pressed ? 0.82 : 1,
      })}
    >
      <View style={{ gap: 1 }}>
        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13 }}>
          {label}
        </Text>
        <Text style={{ color: colors.muted, fontSize: 10.5 }}>{hint}</Text>
      </View>
      <Text
        style={{
          color: colors.text,
          fontSize: 26,
          fontWeight: "700",
          letterSpacing: -1,
          lineHeight: 28,
        }}
      >
        {value}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingBottom: 34,
    gap: 24,
  },
  quickRow: {
    flexDirection: "row",
    gap: 8,
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
});
