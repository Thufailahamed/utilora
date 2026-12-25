import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
const packages = new Map();
for (const root of ["apps", "packages"])
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const directory = join(root, entry.name);
    const manifest = JSON.parse(
      readFileSync(join(directory, "package.json"), "utf8"),
    );
    packages.set(manifest.name, {
      directory,
      dependencies: Object.entries({
        ...manifest.dependencies,
        ...manifest.devDependencies,
      })
        .filter(([, version]) => version.startsWith("workspace:"))
        .map(([name]) => name),
    });
  }
const visiting = new Set(),
  done = new Set();
function visit(name) {
  if (visiting.has(name)) throw Error(`Circular workspace dependency: ${name}`);
  if (done.has(name)) return;
  const pkg = packages.get(name);
  if (!pkg) throw Error(`Missing workspace dependency: ${name}`);
  visiting.add(name);
  for (const dep of pkg.dependencies) {
    if (
      pkg.directory.startsWith("packages/") &&
      packages.get(dep)?.directory.startsWith("apps/")
    )
      throw Error(`${name} imports application ${dep}`);
    visit(dep);
  }
  visiting.delete(name);
  done.add(name);
}
for (const name of packages.keys()) visit(name);
console.log(
  `Validated ${packages.size} workspace packages: no application dependency leakage or workspace cycles.`,
);
