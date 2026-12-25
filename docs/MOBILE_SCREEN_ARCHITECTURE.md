# Mobile Screen Architecture

> **Deferred track:** Native iOS and Android development is deferred under the website-first strategy. This document preserves the existing app architecture for future work; no new native screens or redesigns are planned in current phases. The responsive website and installable PWA are the current mobile experience. See [FUTURE_MOBILE_DEVELOPMENT.md](FUTURE_MOBILE_DEVELOPMENT.md).

Native app source: `apps/mobile` (Expo 58 / React Native 0.88 / Expo Router 58 / SQLite).

## 1. Navigation structure

```
Root Stack (app/_layout.tsx)
├── (tabs) — custom header hidden, themed content background
│   ├── index    Home
│   ├── explore  Explore
│   ├── search   Search
│   ├── workspace Workspace
│   └── profile  Profile
└── tool/[id]    Native header with back button and tool title
```

- Bottom tab bar: 5 items with custom **geometric icons** drawn with views (`TabIcon`: house, compass, magnifier, stacked lines, person) — no emoji or external icon dependency.
- Tab bar uses `colors.surface`/`border`, active `colors.control`, inactive `colors.muted`, hides on keyboard, and respects safe areas via Expo Router/safe-area-context.
- `ToolScreen` uses native stack header + `KeyboardAvoidingView` (iOS padding) + `ScrollView` with bottom safe-area padding.
- Home shortcuts to Explore use route params (`category`, `collection`, `filter`) instead of nested navigators.

## 2. Theme and preferences

- `theme.ts` derives colors from `@utilora/design-tokens` (`lightTheme` / `darkTheme` / `categoryTones`), matching the web neutral + lime identity.
- `preferences.tsx` loads/persists `theme` (`system`/`light`/`dark`), `save_recent_tools`, and `remember_searches` in SQLite.
- `ThemePreference` follows system appearance by default; `PreferencesProvider` also controls `StatusBar` style.
- All preferences persist across launches (verified in simulator for favorites/results; preference loading uses SQLite).

## 3. Local data model (SQLite `utilora.db`, `user_version=3`)

| Table              | Columns                                                        | Use                                                               |
| ------------------ | -------------------------------------------------------------- | ----------------------------------------------------------------- |
| `local_tools`      | `id TEXT PK, favorite INTEGER, recent INTEGER`                 | Favorites + recency timestamp                                     |
| `preferences`      | `key TEXT PK, value TEXT`                                      | theme, save_recent_tools, remember_searches, recent_searches JSON |
| `saved_results`    | `id TEXT PK, tool_id, name, value, created_at`                 | Opt-in saved tool outputs                                         |
| `collections`      | `id TEXT PK, name, created_at`                                 | User collections                                                  |
| `collection_tools` | `collection_id, tool_id, added_at`, PK(collection_id, tool_id) | Collection membership                                             |

`data.ts` centralizes all typed queries and mutations: local tools, favorites, recents, saved results, collections, recent searches, counts and scoped clears.

## 4. Screens

### Home (`screens/home.tsx`)

- Compact branded header + Guest badge.
- Headline, universal search shortcut, 3 quick tiles (Favorites, Offline tools, Workspace items) with real counts.
- Recently used tools (real; empty state when none), Favorites when present, Editor’s picks (editorial, labelled), live category shortcuts, horizontal collections, offline/workspace note card.
- Refresh on focus from SQLite; favorite toggle writes SQLite + haptic feedback.

### Explore (`screens/explore.tsx`)

- `FlatList` with virtualized tool rows and a rich `ListHeaderComponent`.
- Search filter, discovery chips (All tools, Available offline, Favorites), horizontal Featured collections, live categories grouped by canonical category groups, planned divisions note, subcategory chips when a category is selected, result header and reset.
- Route params from Home set category/collection/offline/favorites and reset conflicting filters.
- Tool rows show tone tile, name/description (optional highlight), category/local meta, favorite star; tapping opens the native tool screen.

### Search (`screens/search.tsx`)

- Immediate search with `searchTools(query, "ios")`, category filter chips derived from actual matches, highlighted matched text in names/descriptions, favorite toggling, clear controls.
- Empty query: recent searches (respecting `remember_searches`) + suggested searches + Editor’s picks; recent search saved on submit/open and persisted to SQLite.
- Empty results: honest empty state + alternative chips + clear action.
- Keyboard handled via `keyboardShouldPersistTaps`, `keyboardDismissMode`, auto-focus and custom clear button.

### Workspace (`screens/workspace.tsx`)

- Tabs: Favorites, Recent, Saved, Collections with live counts.
- Search across each tab.
- Favorites: star toggle, empty/search states.
- Recent: remove individual entry; clear all via destructive Alert confirmation; respects save-recent-tools preference (no new records when off).
- Saved: real SQLite rows, tool name/date, expandable selectable output, Share (`expo-sharing`), Delete confirmation.
- Collections: create inline, delete with confirmation, member tool rows with remove, empty state.
- Boundary note: cloud sync is not configured.

### Profile (`screens/profile.tsx`)

- Guest account status + explicit “accounts not configured”.
- Appearance: System / Light / Dark segmented control persisted in SQLite.
- Privacy: real switches for save recent tools and remember recent searches.
- Local data: counts (favorites, recent, saved, collections, searches, offline tools) and destructive actions with Alert confirmations (clear recents/favorites/saved/collections/reset all; reset keeps theme/privacy prefs).
- Help/about facts: language English (US), notifications not configured, free guest plan, cloud sync not configured, version 0.0.1.

### Tool screen (`app/tool/[id].tsx`)

- Header/brand tone tile, title, description, badges (Runs locally, Guest-first, credit/API call).
- Favorite + reset controls; input card with headline field cards.
- Inputs: selectable option chips for all select fields (including units), numeric inputs, multiline text inputs (monospace for code/CSV/diff), native file picker for file fields, example state + clear example.
- File selection: `pickFile()` via Expo Document Picker/FileSystem, 1 MB limit, selected file name/size/type, remove; SHA text selection clears file and vice versa.
- Validation: numeric/select/required/custom per tool (percentage zero base, unit family/absolute zero, JSON syntax, Base64, URL decoding, SHA single-source, image presence, QR bounds, UUID bounds, schema fallback).
- Execution: shared `execute(..., {environment:"native"})`, abort controller with Cancel button, ActivityIndicator + stage label, haptics on success/error, runtime error mapping.
- Result: specialized `NativeResult` (hero value, metrics, QR matrix, diff lines, CSV missing table, Base64 bytes; monospaced selectable text fallback).
- Actions: Copy result (`Clipboard.setString`), Save result (SQLite `saved_results`), Share result (`expo-sharing` temp file), status/save messages, duration/local meta.
- Collections card: toggle existing collection membership, create new collection with tool pre-added.
- How it works & privacy card + related tools list (4 registry-derived).

## 5. Accessibility and native behavior

- Interactive controls use `Pressable` with `accessibilityRole="button"`, `accessibilityLabel`, selected/disabled states; text inputs have `accessibilityLabel`.
- Touch targets are 44px+ (tabs ~49px tall, buttons min 46px, file/collection rows 44px+).
- Safe area top via `SafeAreaView` in tabs and bottom via stack header/insets; tool screen uses `useSafeAreaInsets` bottom padding.
- Native file picker, sharing, haptics, clipboard and keyboard avoidance are used; no WebViews.
- Theme icons/controls rely on text + shape, not color alone.

## 6. Verification status

- TypeScript typecheck passes.
- `expo export --platform all` succeeds (iOS + Android Hermes bundles).
- Native iOS Release simulator build succeeds; installed on booted iPhone 17 Pro (iOS 26.5).
- Maestro `reference-tool.yaml` passed on fresh install: open tool, add favorite, run (result 30), copy, save to workspace, navigate saved results, relaunch, confirm favorite persisted.
- Maestro `phase1-flow.yaml` passed and captured 7 screenshots under `docs/screenshots/mobile/`.
- Android physical-device interaction, tablet layout, full screen-reader audits and native collection/delete test flows remain unverified; document in Phase 2.
