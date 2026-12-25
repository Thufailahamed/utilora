import { inputNumber, inputString } from "../core/spec.ts";
import { round } from "../daily/index.ts";
import {
  dailyCalculator,
  integerOutput,
  listOutput,
  numberField,
  numberOutput,
  selectField,
  textField,
  textOutput,
} from "./daily-shared.ts";

function parseHttpUrl(raw: string): URL | null {
  try {
    const url = new URL(raw);
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

export const dailyDigitalSpecs = [
  dailyCalculator({
    id: "bookmark_organizer",
    name: "Bookmark Organizer",
    slug: "bookmark-organizer",
    topic: "digital",
    description:
      "Organize bookmarks by category, find duplicates and invalid links, and count domains. Nothing is read from your browser.",
    keywords: ["bookmarks", "links", "organizer"],
    formula: {
      id: "daily.bookmarks",
      expression: "duplicates = urls with count > 1",
      assumptions: [
        "You paste bookmarks yourself; browser bookmarks are never read.",
        "Only http(s) links are accepted.",
      ],
    },
    fields: [
      textField(
        "bookmarks",
        "Bookmarks",
        "MDN|https://developer.mozilla.org|Learning|docs\nNext.js|https://nextjs.org|Learning|docs\nMDN again|https://developer.mozilla.org|Reference|docs\nBroken|not-a-url|Other|",
        {
          hint: "One per line: title | url | category | tags.",
        },
      ),
      textField("categoryFilter", "Category filter (optional)", "", {
        rows: 1,
      }),
    ],
    outputs: [
      integerOutput("validCount", "Valid bookmarks"),
      integerOutput("invalidCount", "Invalid links"),
      integerOutput("duplicateCount", "Duplicate URLs"),
      listOutput("domains", "Domains"),
      listOutput("byCategory", "By category"),
    ],
    example: {},
    compute: (input) => {
      const bookmarks = inputString(input, "bookmarks")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [title, url, category, tags] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!title || !url)
            throw new Error("Each bookmark needs “title | url”.");
          return {
            title,
            url,
            category: category || "Other",
            tags: (tags ?? "").split(/[,;]+/).filter(Boolean),
          };
        });
      const filter = inputString(input, "categoryFilter").trim();
      const valid = bookmarks.filter((bookmark) => parseHttpUrl(bookmark.url));
      const urls = new Map<string, number>();
      for (const bookmark of valid)
        urls.set(bookmark.url, (urls.get(bookmark.url) ?? 0) + 1);
      const domains = new Map<string, number>();
      for (const bookmark of valid) {
        const host = parseHttpUrl(bookmark.url)!.hostname;
        domains.set(host, (domains.get(host) ?? 0) + 1);
      }
      const categories = new Map<string, string[]>();
      for (const bookmark of bookmarks)
        if (!filter || bookmark.category === filter)
          categories.set(bookmark.category, [
            ...(categories.get(bookmark.category) ?? []),
            bookmark.title,
          ]);
      return {
        validCount: valid.length,
        invalidCount: bookmarks.length - valid.length,
        duplicateCount: [...urls.values()].filter((count) => count > 1).length,
        domains: [...domains.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([host, count]) => `${host}: ${count}`),
        byCategory: [...categories.entries()].map(
          ([category, titles]) => `${category}: ${titles.join(", ")}`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "reading_list_tracker",
    name: "Reading List Tracker",
    slug: "reading-list-tracker",
    topic: "digital",
    description:
      "Track pages read across your reading list, see each book's progress and what to read next. Saved locally on the page.",
    keywords: ["reading list", "books", "progress"],
    formula: {
      id: "daily.reading_list",
      expression: "progress = pagesRead / pages",
      assumptions: [
        "Page counts and progress are yours.",
        "No book service is contacted.",
      ],
    },
    fields: [
      textField(
        "books",
        "Books",
        "Dune|Frank Herbert|412|180|reading\nBlue Machine|Helen Czerski|320|320|finished\nThe Hobbit|J.R.R. Tolkien|310|0|queued",
        {
          hint: "One per line: title | author | pages | pages read | status.",
        },
      ),
    ],
    outputs: [
      integerOutput("bookCount", "Books"),
      integerOutput("finishedCount", "Finished"),
      integerOutput("pagesRead", "Pages read"),
      integerOutput("pagesLeft", "Pages left"),
      textOutput("nextBook", "Next to read"),
      listOutput("progress", "Progress by book"),
    ],
    example: {},
    compute: (input) => {
      const books = inputString(input, "books")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [title, author, pages, read, status] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!title || !pages)
            throw new Error(
              "Each book needs “title | author | pages | read | status”.",
            );
          const total = Number(pages);
          const done = Number(read ?? 0);
          if (!(total > 0)) throw new Error(`“${title}” needs positive pages.`);
          if (done < 0 || done > total)
            throw new Error(`“${title}” has pages read outside 0–${total}.`);
          return {
            title,
            author: author ?? "",
            pages: total,
            read: done,
            status: status ?? "queued",
          };
        });
      const pagesRead = books.reduce((sum, book) => sum + book.read, 0);
      const pagesLeft = books.reduce(
        (sum, book) => sum + (book.pages - book.read),
        0,
      );
      const next = books.find(
        (book) => book.status !== "finished" && book.read < book.pages,
      );
      return {
        bookCount: books.length,
        finishedCount: books.filter(
          (book) => book.read === book.pages || book.status === "finished",
        ).length,
        pagesRead,
        pagesLeft,
        nextBook: next ? next.title : "Everything is finished",
        progress: books.map(
          (book) =>
            `${book.title}: ${book.read}/${book.pages} (${round((book.read / book.pages) * 100, 0)}%)`,
        ),
      };
    },
  }),

  dailyCalculator({
    id: "movie_tv_watchlist",
    name: "Movie and TV Watchlist",
    slug: "movie-tv-watchlist",
    topic: "digital",
    description:
      "Track films and series: watch progress per show, statuses and your highest-rated titles.",
    keywords: ["watchlist", "movies", "tv"],
    formula: {
      id: "daily.watchlist",
      expression: "series progress = watched episodes / episodes",
      assumptions: [
        "Episode counts are only required for series.",
        "Ratings are your own 1–10 scores.",
      ],
    },
    fields: [
      textField(
        "entries",
        "Watchlist",
        "Severance|tv|watching|9|10|4\nThe Bear|tv|finished|8|28|28\nDune|movie|watched|8|1|1\nArrival|movie|queued|0|1|0",
        {
          hint: "One per line: title | type | status | rating | episodes | watched.",
        },
      ),
    ],
    outputs: [
      integerOutput("count", "Titles"),
      integerOutput("watching", "Watching"),
      integerOutput("finished", "Finished"),
      numberOutput("averageRating", "Average rating", "/10"),
      textOutput("topRated", "Top rated"),
      listOutput("seriesProgress", "Series progress"),
    ],
    example: {},
    compute: (input) => {
      const entries = inputString(input, "entries")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [title, type, status, rating, episodes, watched] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!title || !type)
            throw new Error(
              "Each title needs “title | type | status | rating”.",
            );
          if (type !== "movie" && type !== "tv")
            throw new Error("Type must be movie or tv.");
          const ratingValue = Number(rating ?? 0);
          if (ratingValue < 0 || ratingValue > 10)
            throw new Error("Ratings must be 0–10.");
          const total = Number(episodes ?? 1);
          const seen = Number(watched ?? 0);
          if (seen < 0 || total < 1 || seen > total)
            throw new Error(`“${title}” has invalid episode counts.`);
          return {
            title,
            type,
            status: status ?? "queued",
            rating: ratingValue,
            episodes: total,
            watched: seen,
          };
        });
      const rated = entries.filter((entry) => entry.rating > 0);
      return {
        count: entries.length,
        watching: entries.filter((entry) => entry.status === "watching").length,
        finished: entries.filter(
          (entry) => entry.status === "finished" || entry.status === "watched",
        ).length,
        averageRating: rated.length
          ? round(
              rated.reduce((sum, entry) => sum + entry.rating, 0) /
                rated.length,
              1,
            )
          : 0,
        topRated:
          [...rated].sort((a, b) => b.rating - a.rating)[0]?.title ??
          "None rated",
        seriesProgress: entries
          .filter((entry) => entry.type === "tv")
          .map(
            (entry) =>
              `${entry.title}: ${entry.watched}/${entry.episodes} episodes`,
          ),
      };
    },
  }),

  dailyCalculator({
    id: "personal_collection_tracker",
    name: "Personal Collection Tracker",
    slug: "personal-collection-tracker",
    topic: "digital",
    description:
      "Track any collection by category, quantity, value and condition, with totals and duplicate names.",
    keywords: ["collection", "hobby", "inventory"],
    formula: {
      id: "daily.collection",
      expression: "value = Σ quantity × unit value",
      assumptions: [
        "Values are your estimates.",
        "Stored locally on the page; nothing is uploaded.",
      ],
    },
    fields: [
      textField(
        "items",
        "Items",
        "Amazing Spider-Man #300|Comics|1|450|near mint\nDune first edition|Books|1|1200|good\nVinyl: Blue Train|Records|1|120|very good\nAmazing Spider-Man #300|Comics|1|380|good",
        {
          hint: "One per line: name | category | quantity | value | condition.",
        },
      ),
    ],
    outputs: [
      integerOutput("itemCount", "Items"),
      numberOutput("totalValue", "Total value"),
      textOutput("mostValuable", "Most valuable"),
      listOutput("byCategory", "Value by category"),
      listOutput("duplicates", "Duplicate names"),
    ],
    example: {},
    compute: (input) => {
      const items = inputString(input, "items")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, category, quantity, value, condition] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!name || !quantity || !value)
            throw new Error(
              "Each item needs “name | category | quantity | value”.",
            );
          if (!(Number(quantity) > 0))
            throw new Error(`“${name}” needs a positive quantity.`);
          return {
            name,
            category: category || "Other",
            quantity: Number(quantity),
            value: Number(value),
            condition: condition || "unspecified",
          };
        });
      if (items.length === 0) throw new Error("Add at least one item.");
      const byCategory = new Map<string, number>();
      for (const item of items)
        byCategory.set(
          item.category,
          (byCategory.get(item.category) ?? 0) + item.quantity * item.value,
        );
      const names = new Map<string, number>();
      for (const item of items)
        names.set(item.name, (names.get(item.name) ?? 0) + 1);
      return {
        itemCount: items.length,
        totalValue: round(
          items.reduce((sum, item) => sum + item.quantity * item.value, 0),
          2,
        ),
        mostValuable: [...items].sort((a, b) => b.value - a.value)[0]!.name,
        byCategory: [...byCategory.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([category, value]) => `${category}: ${round(value, 2)}`),
        duplicates: [...names.entries()]
          .filter(([, count]) => count > 1)
          .map(([name]) => name),
      };
    },
  }),

  dailyCalculator({
    id: "digital_file_organization_planner",
    name: "Digital File Organization Planner",
    slug: "digital-file-organization-planner",
    topic: "digital",
    description:
      "Plan a folder scheme for a messy file list: sort by type, project or date, and surface large or old files.",
    keywords: ["files", "organize", "folders"],
    formula: {
      id: "daily.file_organization",
      expression:
        "folder(file) = scheme key; cleanup = size ≥ large or age ≥ old",
      assumptions: [
        "Only the file names and sizes you paste are used; no files are accessed.",
        "Suggested folders are a plan, never automatic moves.",
      ],
    },
    fields: [
      textField(
        "files",
        "Files",
        "invoice-march.pdf|2.4|pdf|40\nholiday.jpg|4.8|jpg|400\nnotes.txt|0.1|txt|3\nbackup.zip|900|zip|800\npresentation.pptx|12|pptx|90",
        {
          hint: "One per line: name | size MB | type | age days.",
        },
      ),
      selectField("scheme", "Folder scheme", "by-type", [
        "by-type",
        "by-date",
        "by-size",
      ]),
      textField("today", "Today", "2026-12-23", {
        rows: 1,
        hint: "YYYY-MM-DD",
      }),
      numberField("largeFileMb", "Large file threshold", 100, {
        min: 1,
        max: 1e6,
      }),
      numberField("oldFileDays", "Old file threshold", 365, {
        min: 1,
        max: 10000,
      }),
    ],
    outputs: [
      integerOutput("fileCount", "Files"),
      numberOutput("totalSizeMb", "Total size", "MB"),
      listOutput("folders", "Suggested folders"),
      listOutput("cleanup", "Cleanup candidates"),
      listOutput("plan", "Plan"),
    ],
    example: {},
    compute: (input) => {
      const files = inputString(input, "files")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [name, size, type, age] = line
            .split("|")
            .map((cell) => cell.trim());
          if (!name || !size)
            throw new Error(
              "Each file needs “name | size MB | type | age days”.",
            );
          return {
            name,
            size: Number(size),
            type: (type || "other").replace(/^\./, "").toLowerCase(),
            age: Number(age ?? 0),
          };
        });
      if (files.length === 0) throw new Error("Add at least one file.");
      const scheme = inputString(input, "scheme");
      const todayYear = Number(inputString(input, "today").slice(0, 4));
      if (!Number.isInteger(todayYear))
        throw new Error("Enter today as YYYY-MM-DD.");
      const large = inputNumber(input, "largeFileMb");
      const old = inputNumber(input, "oldFileDays");
      const folderOf = (file: (typeof files)[number]) => {
        if (scheme === "by-type") return file.type;
        if (scheme === "by-size")
          return file.size >= large
            ? "large"
            : file.size >= 10
              ? "medium"
              : "small";
        // Age in days back from the supplied date; no clock is read.
        const epoch = Date.UTC(todayYear, 0, 1) - file.age * 86_400_000;
        return String(new Date(epoch).getUTCFullYear());
      };
      const folders = new Map<string, { files: string[]; size: number }>();
      for (const file of files) {
        const key = folderOf(file);
        const entry = folders.get(key) ?? { files: [], size: 0 };
        entry.files.push(file.name);
        entry.size = round(entry.size + file.size, 2);
        folders.set(key, entry);
      }
      return {
        fileCount: files.length,
        totalSizeMb: round(
          files.reduce((sum, file) => sum + file.size, 0),
          2,
        ),
        folders: [...folders.entries()]
          .sort((a, b) => b[1].size - a[1].size)
          .map(
            ([folder, entry]) =>
              `${folder}/: ${entry.files.length} files · ${entry.size} MB`,
          ),
        cleanup: files
          .filter((file) => file.size >= large || file.age >= old)
          .map(
            (file) => `${file.name} (${file.size} MB, ${file.age} days old)`,
          ),
        plan: files
          .map((file) => `Move “${file.name}” → ${folderOf(file)}/`)
          .slice(0, 20),
      };
    },
  }),
];
