import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import * as Haptics from "expo-haptics";
import {
  editorialCollections,
  getTool,
  productCategories,
  searchTools,
  type RegisteredTool,
} from "@utilora/tool-registry";
import { Chip, EmptyState, TabScreen, ToolRow } from "../components/ui";
import {
  getLocalTools,
  getRecentSearches,
  mobileRegistry,
  saveRecentSearches,
  toggleFavoriteState,
} from "../data";
import { usePreferences } from "../preferences";
import { useTheme } from "../theme";

const suggestedQueries = [
  "Percentage",
  "JSON formatter",
  "QR code",
  "Image size",
  "Word count",
  "Base64",
];

const suggestedToolIds = [
  "percentage_calculator",
  "json_formatter",
  "qr_generator",
  "image_inspector",
  "text_diff",
];

export function SearchScreen() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { colors, tones } = useTheme();
  const { rememberSearches } = usePreferences();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [searches, setSearches] = useState<string[]>([]);

  const refresh = useCallback(() => {
    void Promise.all([getLocalTools(db), getRecentSearches(db)]).then(
      ([tools, recentSearches]) => {
        setFavorites(tools.favorites);
        setSearches(recentSearches);
      },
    );
  }, [db]);
  useFocusEffect(refresh);

  const trimmed = query.trim();
  const searching = trimmed.length > 0;

  const suggestedTools = useMemo(
    () =>
      suggestedToolIds
        .map((id) => getTool(id))
        .filter((tool): tool is RegisteredTool => Boolean(tool)),
    [],
  );

  const results = useMemo(() => {
    if (!searching) return suggestedTools;
    return searchTools(query, "ios").filter(
      (tool) => !category || tool.category === category,
    );
  }, [query, category, searching, suggestedTools]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    if (!searching) return counts;
    for (const tool of searchTools(query, "ios"))
      counts.set(tool.category, (counts.get(tool.category) ?? 0) + 1);
    return counts;
  }, [query, searching]);

  async function rememberSearch(value: string) {
    if (!rememberSearches) return;
    const next = [
      value,
      ...searches.filter((item) => item.toLowerCase() !== value.toLowerCase()),
    ].slice(0, 8);
    setSearches(next);
    await saveRecentSearches(db, next);
  }

  async function clearSearchHistory() {
    setSearches([]);
    await saveRecentSearches(db, []);
  }

  async function toggleFavorite(tool: RegisteredTool) {
    await toggleFavoriteState(db, tool.id);
    void Haptics.selectionAsync();
    refresh();
  }

  function openTool(tool: RegisteredTool) {
    if (searching) void rememberSearch(trimmed);
    void Haptics.selectionAsync();
    router.push({ pathname: "/tool/[id]", params: { id: tool.id } });
  }

  const visibleCategories = productCategories.filter(
    (item) => item.published && (categoryCounts.get(item.id) ?? 0) > 0,
  );

  const header = (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 5 }}>
        <Text style={[styles.eyebrow, { color: colors.muted }]}>Search</Text>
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
          Search {mobileRegistry.length} tools.
        </Text>
      </View>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          minHeight: 54,
          paddingHorizontal: 14,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surface,
        }}
      >
        <Text style={{ color: colors.muted, fontSize: 19 }}>⌕</Text>
        <TextInput
          ref={inputRef}
          accessibilityLabel="Search tools"
          placeholder="Search by tool, task or alias…"
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => {
            if (trimmed) void rememberSearch(trimmed);
          }}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          autoFocus
          style={{ flex: 1, minHeight: 50, color: colors.text, fontSize: 16 }}
        />
        {query.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            hitSlop={10}
            onPress={() => {
              setQuery("");
              setCategory("");
              inputRef.current?.focus();
            }}
            style={{
              minHeight: 36,
              paddingHorizontal: 8,
              justifyContent: "center",
            }}
          >
            <Text style={{ color: colors.muted, fontSize: 21 }}>×</Text>
          </Pressable>
        )}
      </View>

      {!searching && (
        <>
          {searches.length > 0 && (
            <View style={{ gap: 8 }}>
              <View style={styles.rowBetween}>
                <Text style={[styles.label, { color: colors.text }]}>
                  Recent searches
                </Text>
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => void clearSearchHistory()}
                >
                  <Text
                    style={{
                      color: colors.muted,
                      fontSize: 12.5,
                      fontWeight: "600",
                    }}
                  >
                    Clear
                  </Text>
                </Pressable>
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
                {searches.map((item) => (
                  <Chip
                    key={item}
                    label={item}
                    colors={colors}
                    onPress={() => setQuery(item)}
                  />
                ))}
              </View>
            </View>
          )}
          <View style={{ gap: 8 }}>
            <Text style={[styles.label, { color: colors.text }]}>
              Suggested searches
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
              {suggestedQueries.map((item) => (
                <Chip
                  key={item}
                  label={item}
                  colors={colors}
                  onPress={() => setQuery(item)}
                />
              ))}
            </View>
          </View>
        </>
      )}

      {searching && visibleCategories.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 7, paddingRight: 8 }}
        >
          <Chip
            label="All categories"
            selected={!category}
            onPress={() => setCategory("")}
            colors={colors}
          />
          {visibleCategories.map((item) => (
            <Chip
              key={item.id}
              label={item.name}
              selected={category === item.id}
              onPress={() => setCategory(category === item.id ? "" : item.id)}
              colors={colors}
              count={categoryCounts.get(item.id)}
            />
          ))}
        </ScrollView>
      )}

      <View style={styles.rowBetween}>
        <Text
          accessibilityRole="header"
          style={{
            color: colors.text,
            fontSize: 18,
            fontWeight: "700",
            letterSpacing: -0.35,
          }}
        >
          {searching
            ? `${results.length} ${results.length === 1 ? "result" : "results"}`
            : "Suggested tools"}
        </Text>
        {searching && category ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => setCategory("")}
          >
            <Text
              style={{ color: colors.muted, fontSize: 12.5, fontWeight: "600" }}
            >
              Clear filter
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  return (
    <TabScreen colors={colors}>
      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={header}
        ListHeaderComponentStyle={{ marginBottom: 12 }}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={{ gap: 12 }}>
            <EmptyState
              title={`No tools match “${trimmed}”`}
              description="Check the spelling, describe the task differently or try one of these suggestions. Only published tools are searchable."
              colors={colors}
              actionLabel="Clear search"
              onAction={() => {
                setQuery("");
                setCategory("");
                inputRef.current?.focus();
              }}
            />
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 7,
                justifyContent: "center",
              }}
            >
              {suggestedQueries.slice(0, 4).map((item) => (
                <Chip
                  key={item}
                  label={item}
                  colors={colors}
                  onPress={() => {
                    setQuery(item);
                    setCategory("");
                  }}
                />
              ))}
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <ToolRow
            tool={item}
            colors={colors}
            tones={tones}
            highlightedQuery={searching ? trimmed : undefined}
            onPress={() => openTool(item)}
            favorite={favorites.includes(item.id)}
            onToggleFavorite={() => void toggleFavorite(item)}
          />
        )}
        ListFooterComponent={
          !searching && editorialCollections.length > 0 ? (
            <View style={{ marginTop: 18, gap: 6 }}>
              <Text
                style={{ color: colors.muted, fontSize: 12, lineHeight: 17 }}
              >
                Try a collection in Explore:{" "}
                {editorialCollections
                  .slice(0, 4)
                  .map((item) => item.name)
                  .join(" · ")}
                .
              </Text>
            </View>
          ) : undefined
        }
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
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  label: {
    fontSize: 13.5,
    fontWeight: "700",
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
});
