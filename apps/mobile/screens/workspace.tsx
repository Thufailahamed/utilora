import { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import * as Crypto from "expo-crypto";
import * as Haptics from "expo-haptics";
import { getTool, type RegisteredTool } from "@utilora/tool-registry";
import {
  ActionButton,
  Badge,
  Card,
  Chip,
  EmptyState,
  PageTitle,
  TabScreen,
  ToolRow,
} from "../components/ui";
import {
  clearRecentTools,
  createCollectionRecord,
  deleteCollectionRecord,
  deleteSavedResult,
  getCollections,
  getLocalTools,
  getSavedResults,
  removeRecentTool,
  setCollectionTool,
  toggleFavoriteState,
  type CollectionRow,
  type SavedResultRow,
} from "../data";
import { shareResult } from "../platform";
import { useTheme } from "../theme";

type Tab = "favorites" | "recent" | "saved" | "collections";

const tabs: { id: Tab; label: string }[] = [
  { id: "favorites", label: "Favorites" },
  { id: "recent", label: "Recent" },
  { id: "saved", label: "Saved" },
  { id: "collections", label: "Collections" },
];

function formatDate(timestamp: number) {
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(timestamp);
}

function toolFromId(id: string) {
  return getTool(id);
}

export function WorkspaceScreen() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { colors, tones } = useTheme();
  const [tab, setTab] = useState<Tab>("favorites");
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recents, setRecents] = useState<string[]>([]);
  const [saved, setSaved] = useState<SavedResultRow[]>([]);
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [expandedSaved, setExpandedSaved] = useState<string | null>(null);
  const [newCollection, setNewCollection] = useState("");
  const [collectionError, setCollectionError] = useState("");

  const refresh = useCallback(() => {
    void Promise.all([
      getLocalTools(db),
      getSavedResults(db),
      getCollections(db),
    ]).then(([localTools, savedRows, collectionRows]) => {
      setFavorites(localTools.favorites);
      setRecents(localTools.recents);
      setSaved(savedRows);
      setCollections(collectionRows);
    });
  }, [db]);

  useFocusEffect(refresh);

  const favoriteTools = useMemo(
    () =>
      favorites
        .map(toolFromId)
        .filter((tool): tool is RegisteredTool => Boolean(tool)),
    [favorites],
  );
  const recentTools = useMemo(
    () =>
      recents
        .map(toolFromId)
        .filter((tool): tool is RegisteredTool => Boolean(tool)),
    [recents],
  );

  const normalizedQuery = query.trim().toLowerCase();
  const matches = (text: string) =>
    !normalizedQuery || text.toLowerCase().includes(normalizedQuery);

  const visibleFavorites = favoriteTools.filter(
    (tool) => matches(tool.name) || matches(tool.description),
  );
  const visibleRecents = recentTools.filter(
    (tool) => matches(tool.name) || matches(tool.description),
  );
  const visibleSaved = saved.filter(
    (row) =>
      matches(row.name) ||
      matches(row.tool_id) ||
      matches(row.value.slice(0, 200)),
  );
  const visibleCollections = collections.filter((collection) => {
    if (!normalizedQuery) return true;
    const toolNames = collection.tool_ids
      .map((id) => getTool(id)?.name ?? "")
      .join(" ");
    return matches(collection.name) || matches(toolNames);
  });

  function openTool(tool: RegisteredTool) {
    router.push({ pathname: "/tool/[id]", params: { id: tool.id } });
  }

  async function toggleFavorite(tool: RegisteredTool) {
    await toggleFavoriteState(db, tool.id);
    void Haptics.selectionAsync();
    refresh();
  }

  function confirmClearRecents() {
    Alert.alert(
      "Clear recent tools?",
      "This removes your local recent-tool history. Favorites, saved results and collections are not affected.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear history",
          style: "destructive",
          onPress: () => {
            void clearRecentTools(db).then(() => {
              refresh();
              void Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Success,
              );
            });
          },
        },
      ],
    );
  }

  function confirmDeleteSaved(row: SavedResultRow) {
    Alert.alert(
      "Delete saved result?",
      `“${row.name}” will be removed from this device. This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            void deleteSavedResult(db, row.id).then(refresh);
          },
        },
      ],
    );
  }

  function createCollection() {
    const name = newCollection.trim();
    if (!name) {
      setCollectionError("Give the collection a name.");
      return;
    }
    void createCollectionRecord(db, {
      id: Crypto.randomUUID(),
      name: name.slice(0, 80),
    })
      .then(() => {
        setNewCollection("");
        setCollectionError("");
        refresh();
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        );
      })
      .catch(() => setCollectionError("The collection could not be created."));
  }

  function confirmDeleteCollection(collection: CollectionRow) {
    Alert.alert(
      "Delete collection?",
      `“${collection.name}” will be removed from this device. The tools inside remain available in Explore.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            void deleteCollectionRecord(db, collection.id).then(refresh);
          },
        },
      ],
    );
  }

  function shareSaved(row: SavedResultRow) {
    void shareResult(row.value, "json").catch(() =>
      Alert.alert(
        "Sharing unavailable",
        "This result could not be shared on this device. You can still select and copy the text.",
      ),
    );
  }

  const showSearch = tab !== "collections" || collections.length > 0;

  return (
    <TabScreen colors={colors}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <PageTitle
          eyebrow="Personal workspace"
          title="Workspace"
          subtitle="Favorites, recents, saved results and collections live on this device in SQLite. No account or cloud sync is configured."
          colors={colors}
          right={<Badge label="Local only" tone="outline" colors={colors} />}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 7, paddingRight: 6 }}
        >
          {tabs.map((item) => (
            <Chip
              key={item.id}
              label={
                item.id === "favorites"
                  ? `${item.label} (${favorites.length})`
                  : item.id === "recent"
                    ? `${item.label} (${recents.length})`
                    : item.id === "saved"
                      ? `${item.label} (${saved.length})`
                      : `${item.label} (${collections.length})`
              }
              selected={tab === item.id}
              onPress={() => {
                setTab(item.id);
                setQuery("");
              }}
              colors={colors}
            />
          ))}
        </ScrollView>

        {showSearch && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              minHeight: 44,
              paddingHorizontal: 12,
              borderRadius: 13,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface,
            }}
          >
            <Text style={{ color: colors.muted, fontSize: 16 }}>⌕</Text>
            <TextInput
              accessibilityLabel={`Search ${tab}`}
              placeholder={`Search ${tab}…`}
              placeholderTextColor={colors.muted}
              value={query}
              onChangeText={setQuery}
              style={{
                flex: 1,
                minHeight: 42,
                color: colors.text,
                fontSize: 14,
              }}
              autoCorrect={false}
              autoCapitalize="none"
            />
            {query.length > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={10}
                onPress={() => setQuery("")}
              >
                <Text style={{ color: colors.muted, fontSize: 19 }}>×</Text>
              </Pressable>
            )}
          </View>
        )}

        {tab === "favorites" && (
          <View style={{ gap: 8 }}>
            {favoriteTools.length === 0 ? (
              <EmptyState
                title="No favorites yet"
                description="Tap the star on any tool to keep it close. Favorites work without an account and stay on this device."
                colors={colors}
                actionLabel="Explore tools"
                onAction={() => router.push("/explore")}
              />
            ) : visibleFavorites.length === 0 ? (
              <EmptyState
                title="No favorites match"
                description="Try a different search."
                colors={colors}
                actionLabel="Clear search"
                onAction={() => setQuery("")}
              />
            ) : (
              visibleFavorites.map((tool) => (
                <ToolRow
                  key={tool.id}
                  tool={tool}
                  colors={colors}
                  tones={tones}
                  onPress={() => openTool(tool)}
                  favorite
                  onToggleFavorite={() => void toggleFavorite(tool)}
                />
              ))
            )}
          </View>
        )}

        {tab === "recent" && (
          <View style={{ gap: 8 }}>
            {recentTools.length === 0 ? (
              <EmptyState
                title="No recent tools yet"
                description="Tools you open appear here on this device. You can pause recent recording in Profile."
                colors={colors}
                actionLabel="Explore tools"
                onAction={() => router.push("/explore")}
              />
            ) : (
              <>
                <View style={styles.rowBetween}>
                  <Text style={{ color: colors.muted, fontSize: 12.5 }}>
                    {visibleRecents.length} of {recentTools.length} recent tools
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={confirmClearRecents}
                    hitSlop={8}
                    style={{ minHeight: 34, justifyContent: "center" }}
                  >
                    <Text
                      style={{
                        color: colors.error,
                        fontSize: 12.5,
                        fontWeight: "600",
                      }}
                    >
                      Clear history
                    </Text>
                  </Pressable>
                </View>
                {visibleRecents.length === 0 ? (
                  <EmptyState
                    title="No recent tools match"
                    description="Try a different search."
                    colors={colors}
                    actionLabel="Clear search"
                    onAction={() => setQuery("")}
                  />
                ) : (
                  visibleRecents.map((tool) => (
                    <ToolRow
                      key={tool.id}
                      tool={tool}
                      colors={colors}
                      tones={tones}
                      onPress={() => openTool(tool)}
                      onRemove={() => {
                        void removeRecentTool(db, tool.id).then(refresh);
                      }}
                      removeLabel={`Remove ${tool.name} from recent tools`}
                    />
                  ))
                )}
              </>
            )}
          </View>
        )}

        {tab === "saved" && (
          <View style={{ gap: 10 }}>
            {saved.length === 0 ? (
              <EmptyState
                title="No saved results"
                description="Run any tool and choose Save result to keep its output here. Saved results stay on this device."
                colors={colors}
                actionLabel="Explore tools"
                onAction={() => router.push("/explore")}
              />
            ) : visibleSaved.length === 0 ? (
              <EmptyState
                title="No saved results match"
                description="Try a different search."
                colors={colors}
                actionLabel="Clear search"
                onAction={() => setQuery("")}
              />
            ) : (
              visibleSaved.map((row) => {
                const open = expandedSaved === row.id;
                const tool = getTool(row.tool_id);
                return (
                  <Card key={row.id} colors={colors} style={{ gap: 9 }}>
                    <View style={styles.rowBetween}>
                      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                        <Text
                          style={{
                            color: colors.text,
                            fontWeight: "700",
                            fontSize: 16,
                          }}
                        >
                          {row.name}
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 12 }}>
                          {tool?.name ?? row.tool_id} ·{" "}
                          {formatDate(row.created_at)}
                        </Text>
                      </View>
                      <Badge label="Local" tone="outline" colors={colors} />
                    </View>
                    {open && (
                      <View
                        style={{
                          padding: 12,
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: colors.border,
                          backgroundColor: colors.background,
                        }}
                      >
                        <Text
                          selectable
                          style={{
                            color: colors.text,
                            fontFamily: "Courier",
                            fontSize: 12.5,
                            lineHeight: 18,
                          }}
                        >
                          {row.value}
                        </Text>
                      </View>
                    )}
                    <View
                      style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}
                    >
                      <ActionButton
                        label={open ? "Hide output" : "View output"}
                        variant="secondary"
                        colors={colors}
                        onPress={() => setExpandedSaved(open ? null : row.id)}
                        style={{ minHeight: 38, paddingVertical: 8 }}
                      />
                      <ActionButton
                        label="Share"
                        variant="secondary"
                        colors={colors}
                        onPress={() => shareSaved(row)}
                        style={{ minHeight: 38, paddingVertical: 8 }}
                      />
                      <ActionButton
                        label="Delete"
                        variant="ghost"
                        colors={colors}
                        onPress={() => confirmDeleteSaved(row)}
                        style={{ minHeight: 38, paddingVertical: 8 }}
                      />
                    </View>
                  </Card>
                );
              })
            )}
          </View>
        )}

        {tab === "collections" && (
          <View style={{ gap: 12 }}>
            <Card colors={colors} style={{ gap: 9 }}>
              <Text
                style={{ color: colors.text, fontWeight: "700", fontSize: 15 }}
              >
                New collection
              </Text>
              <View
                style={{ flexDirection: "row", gap: 8, alignItems: "center" }}
              >
                <TextInput
                  accessibilityLabel="New collection name"
                  placeholder="e.g. Client proposals"
                  placeholderTextColor={colors.muted}
                  value={newCollection}
                  maxLength={80}
                  onChangeText={(value) => {
                    setNewCollection(value);
                    setCollectionError("");
                  }}
                  onSubmitEditing={createCollection}
                  style={{
                    flex: 1,
                    minHeight: 44,
                    paddingHorizontal: 12,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: collectionError ? colors.error : colors.border,
                    backgroundColor: colors.background,
                    color: colors.text,
                  }}
                />
                <ActionButton
                  label="Create"
                  colors={colors}
                  onPress={createCollection}
                  style={{ minHeight: 44 }}
                />
              </View>
              {collectionError ? (
                <Text style={{ color: colors.error, fontSize: 12.5 }}>
                  {collectionError}
                </Text>
              ) : (
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  Group tools for a project or routine. Add or remove tools from
                  any tool page.
                </Text>
              )}
            </Card>

            {collections.length === 0 ? (
              <EmptyState
                title="No collections yet"
                description="Create a collection above, then open any tool and tap its collection chip to add it."
                colors={colors}
              />
            ) : visibleCollections.length === 0 ? (
              <EmptyState
                title="No collections match"
                description="Try a different search."
                colors={colors}
                actionLabel="Clear search"
                onAction={() => setQuery("")}
              />
            ) : (
              visibleCollections.map((collection) => (
                <Card key={collection.id} colors={colors} style={{ gap: 10 }}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={{
                          color: colors.text,
                          fontWeight: "700",
                          fontSize: 16,
                        }}
                      >
                        {collection.name}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 12 }}>
                        {collection.tool_ids.length}{" "}
                        {collection.tool_ids.length === 1 ? "tool" : "tools"} ·
                        created {formatDate(collection.created_at)}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${collection.name}`}
                      onPress={() => confirmDeleteCollection(collection)}
                      hitSlop={8}
                      style={{
                        minHeight: 36,
                        justifyContent: "center",
                        paddingLeft: 10,
                      }}
                    >
                      <Text
                        style={{
                          color: colors.error,
                          fontSize: 12.5,
                          fontWeight: "600",
                        }}
                      >
                        Delete
                      </Text>
                    </Pressable>
                  </View>
                  {collection.tool_ids.length === 0 ? (
                    <Text
                      style={{
                        color: colors.muted,
                        fontSize: 13,
                        lineHeight: 19,
                      }}
                    >
                      No tools in this collection yet. Open a tool and tap this
                      collection’s chip to add it.
                    </Text>
                  ) : (
                    <View style={{ gap: 7 }}>
                      {collection.tool_ids.map((toolId) => {
                        const tool = getTool(toolId);
                        if (!tool) return null;
                        return (
                          <ToolRow
                            key={toolId}
                            tool={tool}
                            colors={colors}
                            tones={tones}
                            onPress={() => openTool(tool)}
                            onRemove={() => {
                              void setCollectionTool(
                                db,
                                collection.id,
                                toolId,
                                false,
                              ).then(refresh);
                            }}
                            removeLabel={`Remove ${tool.name} from ${collection.name}`}
                          />
                        );
                      })}
                    </View>
                  )}
                </Card>
              ))
            )}
          </View>
        )}
      </ScrollView>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 34,
    gap: 16,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
});
