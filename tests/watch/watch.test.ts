import { describe, it, expect, beforeEach } from "vitest";
import {
  SqliteDbAdapter,
  runMigrations,
} from "../../packages/watch-db/src/index";
import {
  DevFixtureAdapter,
  runIngestionPipeline,
  seedDatabase,
} from "../../packages/watch-ingestion/src/index";
import {
  discoverTitles,
  getHomePageData,
  getTitleDetail,
  recommendForMood,
  getPersonalizedRecommendations,
  dismissRecommendation,
  resetRecommendationHistory,
  getUserEntertainmentStats,
  searchTitlesFts,
  hashPassword,
  verifyPassword,
  createSession,
  getSessionUser,
  migrateAnonymousWatchlist,
} from "../../packages/watch-core/src/index";

describe("Utilora Watch — Phase 12 Comprehensive Test Suite", () => {
  let db: SqliteDbAdapter;

  beforeEach(async () => {
    db = new SqliteDbAdapter(":memory:");
    await seedDatabase(db);
  });

  it("runs migrations idempotently and returns plain objects (not null-prototype)", async () => {
    const secondRun = await runMigrations(db);
    expect(secondRun).toEqual([]);
    const titles = await db.all(`SELECT id FROM titles`);
    expect(titles.length).toBeGreaterThanOrEqual(12);
    expect(Object.getPrototypeOf(titles[0])).toBe(Object.prototype);
    const single = await db.get(`SELECT id FROM titles LIMIT 1`);
    expect(Object.getPrototypeOf(single)).toBe(Object.prototype);
  });

  it("handles empty database state gracefully", async () => {
    const emptyDb = new SqliteDbAdapter(":memory:");
    await runMigrations(emptyDb);
    const home = await getHomePageData(emptyDb);
    expect(home.featured).toEqual([]);
    const disc = await discoverTitles(emptyDb, {});
    expect(disc.total).toBe(0);
    expect(disc.items).toEqual([]);
  });

  it("supports dry-run ingestion without mutating catalog", async () => {
    const before = await db.get<{ cnt: number }>(
      `SELECT COUNT(*) as cnt FROM titles`,
    );
    const summary = await runIngestionPipeline(db, new DevFixtureAdapter(), {
      mode: "dry_run",
    });
    const after = await db.get<{ cnt: number }>(
      `SELECT COUNT(*) as cnt FROM titles`,
    );
    expect(summary.processedCount).toBe(before?.cnt);
    expect(summary.createdCount).toBe(0);
    expect(after?.cnt).toBe(before?.cnt);
  });

  it("performs FTS5 universal search across titles and taglines", async () => {
    const orbit = await searchTitlesFts(db, "Silent Orbit");
    expect(orbit.some((t) => t.slug === "chronicle-of-the-silent-orbit")).toBe(
      true,
    );

    const kyoto = await searchTitlesFts(db, "Kyoto");
    expect(kyoto.some((t) => t.slug === "lanterns-of-kyoto")).toBe(true);

    const emptySearch = await searchTitlesFts(db, "   ");
    expect(emptySearch).toEqual([]);
  });

  it("filters titles accurately with combinable discovery filters", async () => {
    const shortDocs = await discoverTitles(db, {
      maxRuntime: 90,
      mediaType: "documentary",
    });
    expect(shortDocs.items.length).toBe(1);
    expect(shortDocs.items[0]?.slug).toBe("beneath-the-pack-ice");

    const koreanThrillers = await discoverTitles(db, {
      language: "ko",
      genre: "thriller",
    });
    expect(koreanThrillers.items.some((t) => t.slug === "harbor-of-ash")).toBe(
      true,
    );
  });

  it("loads homepage carousels and TV episode details", async () => {
    const home = await getHomePageData(db);
    expect(home.featured.length).toBeGreaterThan(0);
    expect(home.collections.length).toBeGreaterThanOrEqual(8);

    const tv = await getTitleDetail(db, "glass-meridian", "US");
    expect(tv).not.toBeNull();
    expect(tv?.seasons.length).toBe(2);
    expect(tv?.episodes.length).toBe(4);
    expect(tv?.availability.length).toBe(1);
  });

  it("respects family-safe filtering and mood scoring in Find Your Next Watch", async () => {
    const familyPicks = await recommendForMood(db, {
      moods: ["family-friendly", "happy"],
      company: "family",
      maxMinutes: 120,
    });
    expect(familyPicks.length).toBeGreaterThan(0);
    expect(
      familyPicks.every(
        (p) => p.certification !== "R" && p.certification !== "TV-MA",
      ),
    ).toBe(true);
    expect(familyPicks[0]?.reasons.length).toBeGreaterThan(0);
  });

  it("hashes passwords, manages sessions, and migrates anonymous watchlists", async () => {
    const hash = await hashPassword("correct-horse-battery");
    expect(await verifyPassword("correct-horse-battery", hash)).toBe(true);
    expect(await verifyPassword("wrong-password", hash)).toBe(false);

    await db.run(
      `INSERT INTO users (id, email, username, display_name, password_hash) VALUES ('usr_1', 'test@utilora.dev', 'cinephile', 'Cinephile', ?)`,
      [hash],
    );
    const sessId = await createSession(db, "usr_1");
    const user = await getSessionUser(db, sessId);
    expect(user?.username).toBe("cinephile");

    const migrated = await migrateAnonymousWatchlist(db, "usr_1", [
      { titleId: "ttl_harbor-of-ash", status: "completed", personalRating: 9 },
    ]);
    expect(migrated).toBe(1);
  });

  it("computes personalized recommendations, supports dismissal, and resets history", async () => {
    const hash = await hashPassword("pass1234");
    await db.run(
      `INSERT INTO users (id, email, username, display_name, password_hash) VALUES ('usr_rec', 'rec@utilora.dev', 'recuser', 'Rec User', ?)`,
      [hash],
    );
    await migrateAnonymousWatchlist(db, "usr_rec", [
      {
        titleId: "ttl_chronicle-of-the-silent-orbit",
        status: "completed",
        personalRating: 9,
      },
      { titleId: "ttl_glass-meridian", status: "watching" },
    ]);

    const shelves = await getPersonalizedRecommendations(db, "usr_rec", {
      hideWatched: true,
    });
    expect(
      shelves.continueWatching.some((t) => t.id === "ttl_glass-meridian"),
    ).toBe(true);
    expect(
      shelves.becauseYouWatched.every(
        (t) => t.id !== "ttl_chronicle-of-the-silent-orbit",
      ),
    ).toBe(true);
    expect(shelves.becauseYouWatched[0]?.reasons[0]).toContain(
      "Because you watched",
    );

    await dismissRecommendation(db, "usr_rec", "ttl_harbor-of-ash");
    const afterDismiss = await getPersonalizedRecommendations(db, "usr_rec", {
      hideWatched: true,
    });
    expect(
      afterDismiss.recommendedTonight.some((t) => t.id === "ttl_harbor-of-ash"),
    ).toBe(false);

    await resetRecommendationHistory(db, "usr_rec");
    const dismissedRows = await db.all(
      `SELECT * FROM dismissed_recommendations WHERE user_id = 'usr_rec'`,
    );
    expect(dismissedRows.length).toBe(0);
  });

  it("computes accurate entertainment statistics from user activity", async () => {
    const hash = await hashPassword("pass1234");
    await db.run(
      `INSERT INTO users (id, email, username, display_name, password_hash) VALUES ('usr_stats', 'stats@utilora.dev', 'statsuser', 'Stats User', ?)`,
      [hash],
    );
    await migrateAnonymousWatchlist(db, "usr_stats", [
      {
        titleId: "ttl_chronicle-of-the-silent-orbit",
        status: "completed",
        personalRating: 9,
      },
      { titleId: "ttl_harbor-of-ash", status: "completed", personalRating: 8 },
    ]);

    const stats = await getUserEntertainmentStats(db, "usr_stats");
    expect(stats.moviesWatched).toBe(2);
    expect(stats.averageRating).toBe(8.5);
    expect(stats.totalHours).toBeGreaterThan(4);
    expect(stats.topGenres.length).toBeGreaterThan(0);
    expect(stats.topDirectors.length).toBeGreaterThan(0);
    expect(stats.topLanguages.some((l) => l.language === "KO")).toBe(true);
  });

  it("supports community blocking and reporting tables", async () => {
    const hash = await hashPassword("pass1234");
    await db.run(
      `INSERT INTO users (id, email, username, display_name, password_hash) VALUES ('usr_a', 'a@utilora.dev', 'usera', 'A', ?), ('usr_b', 'b@utilora.dev', 'userb', 'B', ?)`,
      [hash, hash],
    );
    await db.run(
      `INSERT INTO user_blocks (blocker_user_id, blocked_user_id) VALUES ('usr_a', 'usr_b')`,
    );
    await db.run(
      `INSERT INTO reports (id, reporter_user_id, target_type, target_id, reason) VALUES ('rep_1', 'usr_a', 'user', 'usr_b', 'Spam')`,
    );

    const blocks = await db.all(
      `SELECT * FROM user_blocks WHERE blocker_user_id = 'usr_a'`,
    );
    const reports = await db.all(`SELECT * FROM reports WHERE id = 'rep_1'`);
    expect(blocks.length).toBe(1);
    expect(reports.length).toBe(1);
  });
});
