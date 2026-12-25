# Monorepo Guide

The pnpm workspace contains five apps and shared packages. Turbo orchestrates builds and type checks. `tool-registry` is the canonical contract; `tool-runtime` depends on it; UI and transport layers depend on the runtime. Platform adapters never enter registry code. `packages/product-infrastructure` contains entitlement, advertising, analytics and localization contracts. Avoid circular dependencies; keep network/storage implementation at app boundaries. Use `pnpm --filter <package> <script>` for targeted work.
