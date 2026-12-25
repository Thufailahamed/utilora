// Prebuilt pages in the private R2 bucket "utilora-page-cache". Every deploy
// uploads the pages of its build below its own build id, and the router answers
// them from there without loading the server or rendering.
//
// The cache is read-only while the site runs. Pages that are not prebuilt, such
// as offers, are therefore always rendered live: nobody sees an outdated price,
// and requests for made-up addresses cannot fill the bucket.
import r2 from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";

const pageCache: Pick<typeof r2, "name" | "get" | "set" | "delete"> = {
  // OpenNext uploads the pages of a build only to a cache with this name.
  name: r2.name,
  async get(key, type) {
    return type === "fetch" ? null : r2.get(key, type);
  },
  async set() {},
  async delete() {},
};

export default pageCache;
