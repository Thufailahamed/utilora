import { getLocalDb, runMigrations, type DbAdapter } from "@utilora/watch-db";
import { DevFixtureAdapter } from "./adapters/fixture.js";
import { runIngestionPipeline } from "./pipeline.js";

export async function seedDatabase(db: DbAdapter): Promise<void> {
  await runMigrations(db);
  const adapter = new DevFixtureAdapter();
  await runIngestionPipeline(db, adapter, {
    mode: "bulk",
    maxPages: 10,
    pageSize: 25,
  });

  // Seed all 16 core moods
  const coreMoods = [
    [
      "happy",
      "Happy",
      "Uplifting stories, bright comedies, and feel-good adventures.",
    ],
    [
      "relaxed",
      "Relaxed",
      "Gentle pacing, scenic visuals, and low-stress storytelling.",
    ],
    [
      "romantic",
      "Romantic",
      "Heartfelt connections, timeless love stories, and chemistry.",
    ],
    [
      "emotional",
      "Emotional",
      "Deeply moving character studies that stay with you.",
    ],
    [
      "excited",
      "Excited",
      "High-energy spectacles, momentum, and kinetic thrills.",
    ],
    [
      "adventurous",
      "Adventurous",
      "Expeditions, uncharted worlds, and daring quests.",
    ],
    [
      "thought-provoking",
      "Thought-Provoking",
      "Layered narratives that invite reflection and debate.",
    ],
    [
      "inspirational",
      "Inspirational",
      "True-to-life resilience, triumph, and human spirit.",
    ],
    [
      "nostalgic",
      "Nostalgic",
      "Period atmospheres, retro soundtracks, and warm memories.",
    ],
    [
      "suspenseful",
      "Suspenseful",
      "Tightly wound mysteries, neo-noirs, and edge-of-seat tension.",
    ],
    [
      "comforting",
      "Comforting",
      "Cozy, restorative cinema for quiet evenings.",
    ],
    [
      "mind-bending",
      "Mind-Bending",
      "Non-linear puzzles, sci-fi twists, and reality shifts.",
    ],
    ["funny", "Funny", "Sharp wit, ensemble comedies, and clever satire."],
    ["scary", "Scary", "Atmospheric dread and psychological chills."],
    [
      "motivational",
      "Motivational",
      "Ambition, discipline, and breakthrough moments.",
    ],
    [
      "family-friendly",
      "Family-Friendly",
      "All-ages storytelling everyone can enjoy together.",
    ],
  ] as const;

  for (const [slug, name, desc] of coreMoods) {
    await db.run(
      `INSERT INTO moods (id, slug, name, description) VALUES (?, ?, ?, ?)
       ON CONFLICT(slug) DO UPDATE SET name = excluded.name, description = excluded.description`,
      [`mood_${slug}`, slug, name, desc],
    );
  }

  // Seed curated editorial & dynamic collections
  const collections = [
    {
      id: "col_psych_thrillers",
      slug: "best-psychological-thrillers",
      title: "Best Psychological Thrillers",
      description:
        "Tension-driven mysteries and neo-noirs built on character psychology rather than cheap shocks.",
      type: "editorial",
      items: [
        "ttl_harbor-of-ash",
        "ttl_glass-meridian",
        "ttl_chronicle-of-the-silent-orbit",
      ],
    },
    {
      id: "col_under_90",
      slug: "best-movies-under-90-minutes",
      title: "Best Movies Under 90 Minutes",
      description:
        "Tightly crafted features, documentaries, and short-form gems you can finish in one sitting.",
      type: "dynamic",
      items: ["ttl_beneath-the-pack-ice", "ttl_midnight-at-the-conservatory"],
    },
    {
      id: "col_scifi",
      slug: "best-science-fiction-movies",
      title: "Best Science-Fiction Movies",
      description:
        "Tactile world-building, speculative physics, and human stories at the edge of the cosmos.",
      type: "editorial",
      items: ["ttl_chronicle-of-the-silent-orbit", "ttl_solar-drift-2027"],
    },
    {
      id: "col_korean_thrillers",
      slug: "best-korean-thrillers",
      title: "Best Korean Thrillers",
      description:
        "Razor-sharp plotting, moral ambiguity, and unforgettable atmospheric cinema from South Korea.",
      type: "editorial",
      items: ["ttl_harbor-of-ash"],
    },
    {
      id: "col_japanese_anime",
      slug: "best-japanese-anime",
      title: "Best Japanese Anime",
      description:
        "Handcrafted animation, evocative scores, and genre-defining series.",
      type: "editorial",
      items: ["ttl_lanterns-of-kyoto"],
    },
    {
      id: "col_regional_india",
      slug: "best-malayalam-and-tamil-cinema",
      title: "Best Malayalam & Tamil Cinema",
      description:
        "Grounded storytelling, lyrical realism, and powerhouse performances from South Indian cinema.",
      type: "editorial",
      items: ["ttl_monsoon-tracks", "ttl_kaveri-echoes"],
    },
    {
      id: "col_completed_tv",
      slug: "best-completed-television-series",
      title: "Best Completed Television Series",
      description:
        "Satisfying, self-contained series you can binge from premiere to finale without cliffhangers.",
      type: "dynamic",
      items: ["ttl_lanterns-of-kyoto", "ttl_velvet-static"],
    },
    {
      id: "col_business_true",
      slug: "best-business-and-true-story-dramas",
      title: "Best Business & True-Story Dramas",
      description:
        "High-stakes boardrooms, industrial ambition, and stories inspired by real events.",
      type: "editorial",
      items: ["ttl_the-ledger-of-steel", "ttl_glass-meridian"],
    },
  ];

  for (let i = 0; i < collections.length; i++) {
    const col = collections[i]!;
    await db.run(
      `INSERT INTO collections (id, slug, title, description, collection_type, status, display_order)
       VALUES (?, ?, ?, ?, ?, 'published', ?)
       ON CONFLICT(slug) DO UPDATE SET title = excluded.title, description = excluded.description`,
      [col.id, col.slug, col.title, col.description, col.type, i + 1],
    );
    for (let pos = 0; pos < col.items.length; pos++) {
      await db.run(
        `INSERT OR IGNORE INTO collection_items (collection_id, title_id, position) VALUES (?, ?, ?)`,
        [col.id, col.items[pos], pos + 1],
      );
    }
  }

  // Seed Franchise Watch Order
  await db.run(
    `INSERT OR IGNORE INTO franchises (id, slug, name, description) VALUES (?, ?, ?, ?)`,
    [
      "fran_silent_orbit",
      "silent-orbit-universe",
      "The Silent Orbit Universe",
      "Julian Kerr's interconnected deep-space anthology spanning orbital telemetry and interstellar sail expeditions.",
    ],
  );
  await db.run(
    `INSERT OR IGNORE INTO franchise_items (franchise_id, title_id, release_order, chronological_order, notes)
     VALUES (?, ?, 1, 1, 'Start here: establishes the orbital relay network.')`,
    ["fran_silent_orbit", "ttl_chronicle-of-the-silent-orbit"],
  );
  await db.run(
    `INSERT OR IGNORE INTO franchise_items (franchise_id, title_id, release_order, chronological_order, notes)
     VALUES (?, ?, 2, 2, 'Direct thematic sequel set 15 years later.')`,
    ["fran_silent_orbit", "ttl_solar-drift-2027"],
  );

  // Seed configurable ad placements (disabled by default until policy approval)
  const slots = [
    ["ad_home_mid", "home_mid_banner", "homepage", "responsive_display", 0, 90],
    [
      "ad_discover_feed",
      "discover_in_feed",
      "discovery",
      "in_feed_native",
      0,
      120,
    ],
    [
      "ad_detail_sidebar",
      "detail_sidebar",
      "title_detail",
      "desktop_sidebar",
      0,
      250,
    ],
    [
      "ad_tools_footer",
      "tools_bottom",
      "interactive_tools",
      "responsive_display",
      0,
      90,
    ],
  ] as const;

  for (const [id, slotKey, pageType, format, enabled, minHeight] of slots) {
    await db.run(
      `INSERT OR IGNORE INTO ad_placements (id, slot_key, page_type, format, enabled, min_height_px)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, slotKey, pageType, format, enabled, minHeight],
    );
  }
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith("seed.ts")
) {
  const db = getLocalDb();
  seedDatabase(db)
    .then(() => {
      console.log("Utilora Watch database seeded with dev_fixture catalog.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}
