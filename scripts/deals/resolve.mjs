// Lets Node load the API's TypeScript, which imports the workspace package.
const root = new URL("../../packages/deals-engine/", import.meta.url);
const names = {
  "@utilora/deals-engine": "index.ts",
  "@utilora/deals-engine/catalog": "catalog.ts",
  "@utilora/deals-engine/server": "server.ts",
};
export const resolve = (specifier, context, next) =>
  names[specifier]
    ? { url: new URL(names[specifier], root).href, shortCircuit: true }
    : next(specifier, context);
