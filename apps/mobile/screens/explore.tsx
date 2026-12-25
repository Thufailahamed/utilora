import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import * as Haptics from "expo-haptics";
import {
  categoryGroups,
  editorialCollections,
  getCategory,
  getToolsForCollection,
  productCategories,
  searchTools,
  type RegisteredTool,
} from "@utilora/tool-registry";
import { Chip, EmptyState, TabScreen, ToolRow } from "../components/ui";
import { getLocalTools, toggleFavoriteState, mobileRegistry } from "../data";
import { useTheme } from "../theme";

type Mode = "all" | "offline" | "favorites";

export function ExploreScreen() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { colors, tones } = useTheme();
  const params = useLocalSearchParams<{
    category?: string;
    collection?: string;
    filter?: string;
  }>();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [subcategory, setSubcategory] = useState("");
  const [collection, setCollection] = useState("");
  const [mode, setMode] = useState<Mode>("all");
  const [favorites, setFavorites] = useState<string[]>([]);

  useEffect(() => {
    const paramCategory =
      typeof params.category === "string" ? params.category : "";
    const paramCollection =
      typeof params.collection === "string" ? params.collection : "";
    const paramFilter = typeof params.filter === "string" ? params.filter : "";
    if (paramCategory) {
      setMode("all");
      setCategory(paramCategory);
      setCollection("");
      setSubcategory("");
    }
    if (paramCollection) {
      setMode("all");
      setCollection(paramCollection);
      setCategory("");
      setSubcategory("");
    }
    if (paramFilter === "offline") setMode("offline");
    if (paramFilter === "favorites") setMode("favorites");
  }, [params.category, params.collection, params.filter]);

  const refresh = useCallback(() => {
    void getLocalTools(db).then((tools) => setFavorites(tools.favorites));
  }, [db]);
  useFocusEffect(refresh);

  const liveCategories = productCategories.filter((item) => item.published);
  const plannedCategories = productCategories.filter((item) => !item.published);
  const selectedCategory = category ? getCategory(category) : undefined;
  const selectedCollection = editorialCollections.find(
    (item) => item.slug === collection,
  );

  const topicOptions = useMemo(() => {
    if (!selectedCategory) return [];
    return selectedCategory.subcategories
      .map((subcategoryItem) => ({
        ...subcategoryItem,
        count: mobileRegistry.filter(
          (tool) =>
            tool.category === selectedCategory.id &&
            tool.topics.includes(subcategoryItem.id),
        ).length,
      }))
      .filter((item) => item.count > 0);
  }, [selectedCategory]);

  const tools = useMemo(() => {
    let result = searchTools(query, "ios");
    if (!query.trim()) result = [...mobileRegistry];
    result = result.filter((tool) => {
      if (category && tool.category !== category) return false;
      if (subcategory && !tool.topics.includes(subcategory)) return false;
      if (collection) {
        const ids = getToolsForCollection(collection).map((item) => item.id);
        if (!ids.includes(tool.id)) return false;
      }
      if (mode === "favorites" && !favorites.includes(tool.id)) return false;
      return true;
    });
    return result;
  }, [query, category, subcategory, collection, mode, favorites]);

  async function toggleFavorite(tool: RegisteredTool) {
    await toggleFavoriteState(db, tool.id);
    void Haptics.selectionAsync();
    refresh();
  }

  function resetFilters() {
    setQuery("");
    setCategory("");
    setSubcategory("");
    setCollection("");
    setMode("all");
  }

  const hasFilters = Boolean(
    query || category || subcategory || collection || mode !== "all",
  );

  const header = (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 5 }}>
        <Text style={[styles.eyebrow, { color: colors.muted }]}>Explore</Text>
        <Text
          accessibilityRole="header"
          style={{
            color: colors.text,
            fontSize: 30,
            lineHeight: 34,
            fontWeight: "700",
            letterSpacing: -1.15,
          }}
        >
          Find your next tool.
        </Text>
        <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 20 }}>
          Browse the {liveCategories.length} live categories, curated
          collections and the {mobileRegistry.length} tools available offline on
          this device.
        </Text>
      </View>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          minHeight: 46,
          paddingHorizontal: 13,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surface,
        }}
      >
        <Text style={{ color: colors.muted, fontSize: 17 }}>⌕</Text>
        <TextInput
          accessibilityLabel="Filter explore results"
          placeholder="Filter tools…"
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
          style={{ flex: 1, minHeight: 44, color: colors.text, fontSize: 15 }}
          autoCorrect={false}
          autoCapitalize="none"
        />
        {query.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear filter"
            hitSlop={10}
            onPress={() => setQuery("")}
          >
            <Text style={{ color: colors.muted, fontSize: 20 }}>×</Text>
          </Pressable>
        )}
      </View>

      <View style={{ gap: 8 }}>
        <Text style={[styles.label, { color: colors.text }]}>
          Discovery filters
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
          <Chip
            label="All tools"
            selected={mode === "all"}
            onPress={() => setMode("all")}
            colors={colors}
            count={mobileRegistry.length}
          />
          <Chip
            label="Available offline"
            selected={mode === "offline"}
            onPress={() => setMode("offline")}
            colors={colors}
            count={mobileRegistry.length}
          />
          <Chip
            label="Favorites"
            selected={mode === "favorites"}
            onPress={() => setMode("favorites")}
            colors={colors}
            count={favorites.length}
          />
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Text style={[styles.label, { color: colors.text }]}>
          Featured collections
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 7, paddingRight: 8 }}
        >
          <Chip
            label="All collections"
            selected={!collection}
            onPress={() => {
              setCollection("");
            }}
            colors={colors}
          />
          {editorialCollections.map((item) => (
            <Chip
              key={item.slug}
              label={item.name}
              selected={collection === item.slug}
              onPress={() => {
                setCollection(collection === item.slug ? "" : item.slug);
                setCategory("");
                setSubcategory("");
              }}
              colors={colors}
              count={item.toolIds.length}
            />
          ))}
        </ScrollView>
        {selectedCollection && (
          <View
            style={{
              padding: 12,
              borderRadius: 14,
              backgroundColor: colors.soft,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: colors.text,
                  fontWeight: "700",
                  fontSize: 13.5,
                }}
              >
                {selectedCollection.name}
              </Text>
              <Text
                style={{ color: colors.muted, fontSize: 12, lineHeight: 17 }}
              >
                {selectedCollection.description}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear collection filter"
              hitSlop={10}
              onPress={() => setCollection("")}
            >
              <Text style={{ color: colors.text, fontSize: 18 }}>×</Text>
            </Pressable>
          </View>
        )}
      </View>

      <View style={{ gap: 10 }}>
        <Text style={[styles.label, { color: colors.text }]}>Categories</Text>
        {categoryGroups.map((group) => {
          const categories = liveCategories.filter(
            (item) => item.group === group.id,
          );
          if (categories.length === 0) return null;
          return (
            <View key={group.id} style={{ gap: 6 }}>
              <Text style={[styles.eyebrow, { color: colors.muted }]}>
                {group.name}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
                {categories.map((item) => (
                  <Chip
                    key={item.id}
                    label={item.name}
                    selected={category === item.id}
                    onPress={() => {
                      setCategory(category === item.id ? "" : item.id);
                      setSubcategory("");
                      setCollection("");
                    }}
                    colors={colors}
                    count={
                      mobileRegistry.filter((tool) => tool.category === item.id)
                        .length
                    }
                  />
                ))}
              </View>
            </View>
          );
        })}
        <Text style={{ color: colors.muted, fontSize: 11.5, lineHeight: 16 }}>
          In development:{" "}
          {plannedCategories.map((item) => item.name).join(", ")}.
        </Text>
      </View>

      {selectedCategory && topicOptions.length > 0 && (
        <View style={{ gap: 7 }}>
          <Text style={[styles.label, { color: colors.text }]}>
            {selectedCategory.name} subcategories
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
            <Chip
              label="All"
              selected={!subcategory}
              onPress={() => setSubcategory("")}
              colors={colors}
            />
            {topicOptions.map((item) => (
              <Chip
                key={item.id}
                label={item.name}
                selected={subcategory === item.id}
                onPress={() =>
                  setSubcategory(subcategory === item.id ? "" : item.id)
                }
                colors={colors}
                count={item.count}
              />
            ))}
          </View>
        </View>
      )}

      <View style={{ gap: 2 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <Text
            accessibilityRole="header"
            style={{
              color: colors.text,
              fontSize: 19,
              fontWeight: "700",
              letterSpacing: -0.4,
            }}
          >
            {mode === "favorites"
              ? "Favorite tools"
              : mode === "offline"
                ? "Available offline"
                : selectedCollection
                  ? selectedCollection.name
                  : selectedCategory
                    ? `${selectedCategory.name} tools`
                    : "All tools"}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12.5 }}>
            {tools.length} {tools.length === 1 ? "tool" : "tools"}
          </Text>
        </View>
        {hasFilters && (
          <Pressable
            accessibilityRole="button"
            onPress={resetFilters}
            hitSlop={8}
            style={{
              alignSelf: "flex-start",
              minHeight: 32,
              justifyContent: "center",
            }}
          >
            <Text
              style={{ color: colors.muted, fontSize: 12.5, fontWeight: "600" }}
            >
              Reset all filters
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );

  return (
    <TabScreen colors={colors}>
      <FlatList
        data={tools}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={header}
        ListHeaderComponentStyle={{ marginBottom: 2 }}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        ListEmptyComponent={
          <EmptyState
            title="No tools match"
            description="Try another task, category or collection, or reset the filters. Only published tools appear here."
            colors={colors}
            actionLabel="Reset filters"
            onAction={resetFilters}
          />
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <ToolRow
            tool={item}
            colors={colors}
            tones={tones}
            highlightedQuery={query}
            onPress={() =>
              router.push({ pathname: "/tool/[id]", params: { id: item.id } })
            }
            favorite={favorites.includes(item.id)}
            onToggleFavorite={() => void toggleFavorite(item)}
          />
        )}
      />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 34,
  },
  label: {
    fontSize: 13.5,
    fontWeight: "700",
    letterSpacing: -0.1,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
});
