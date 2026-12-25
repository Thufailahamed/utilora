export type DirectoryFilters = {
  q: string;
  category: string;
  topic: string;
  platform: string;
  sort: "relevance" | "az" | "category" | "recent";
  view: "grid" | "list";
  offline: boolean;
  favorites: boolean;
};

export const defaultDirectoryFilters: DirectoryFilters = {
  q: "",
  category: "",
  topic: "",
  platform: "",
  sort: "relevance",
  view: "grid",
  offline: false,
  favorites: false,
};

type SearchParamsRecord = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function parseDirectoryFilters(
  params: SearchParamsRecord,
): DirectoryFilters {
  const sort = first(params.sort);
  const view = first(params.view);
  const platform = first(params.platform);
  return {
    q: first(params.q).slice(0, 120),
    category: first(params.category),
    topic: first(params.topic),
    platform: ["web", "mobile", "api"].includes(platform) ? platform : "",
    sort: ["relevance", "az", "category", "recent"].includes(sort)
      ? (sort as DirectoryFilters["sort"])
      : "relevance",
    view: view === "list" ? "list" : "grid",
    offline: first(params.offline) === "1",
    favorites: first(params.favorites) === "1",
  };
}

export function directoryFiltersToQuery(filters: DirectoryFilters) {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.category) params.set("category", filters.category);
  if (filters.topic) params.set("topic", filters.topic);
  if (filters.platform) params.set("platform", filters.platform);
  if (filters.sort !== "relevance") params.set("sort", filters.sort);
  if (filters.view !== "grid") params.set("view", filters.view);
  if (filters.offline) params.set("offline", "1");
  if (filters.favorites) params.set("favorites", "1");
  return params.toString();
}

export type SearchPageFilters = {
  q: string;
  category: string;
  platform: string;
  sort: "relevance" | "az" | "category";
};

export const defaultSearchFilters: SearchPageFilters = {
  q: "",
  category: "",
  platform: "",
  sort: "relevance",
};

export function parseSearchFilters(
  params: SearchParamsRecord,
): SearchPageFilters {
  const sort = first(params.sort);
  const platform = first(params.platform);
  return {
    q: first(params.q).slice(0, 120),
    category: first(params.category),
    platform: ["web", "mobile", "api"].includes(platform) ? platform : "",
    sort: ["relevance", "az", "category"].includes(sort)
      ? (sort as SearchPageFilters["sort"])
      : "relevance",
  };
}

export function searchFiltersToQuery(filters: SearchPageFilters) {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.category) params.set("category", filters.category);
  if (filters.platform) params.set("platform", filters.platform);
  if (filters.sort !== "relevance") params.set("sort", filters.sort);
  return params.toString();
}
