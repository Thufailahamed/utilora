# Mobile Architecture

> **Deferred track:** Native iOS and Android development is deferred under Utilora’s website-first strategy. This preserved architecture is not an active development target. See [FUTURE_MOBILE_DEVELOPMENT.md](FUTURE_MOBILE_DEVELOPMENT.md) and [ROADMAP.md](ROADMAP.md). Do not add native screens, AdMob or store configuration during current phases.

See [MOBILE_SCREEN_ARCHITECTURE.md](MOBILE_SCREEN_ARCHITECTURE.md) for the complete Phase 1 screens, data schema, preferences and native verification record.

Summary: Expo Router app with five themed bottom tabs (Home, Explore, Search, Workspace, Profile) plus a native stack tool screen. `@utilora/tool-runtime` executes all 12 tools locally; Expo Document Picker/FileSystem/Sharing/Crypto/Haptics and React Native Clipboard provide native file, share and copy behavior. SQLite (`utilora.db`, v3) stores `local_tools`, `preferences`, `saved_results`, `collections` and `collection_tools`. `PreferencesProvider` persists theme and privacy switches; `@utilora/design-tokens` supplies the canonical neutral/lime palette. No WebView is used. iOS simulator fresh-install Maestro flows and screenshots passed; Android Hermes export passed while physical-device testing remains unverified.
