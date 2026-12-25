// Finds candidate game repositories, scans them without running their code and
// writes a review report. With an operator token the results also go to the
// admin import queue. Nothing here approves or publishes a game.
//
//   node scripts/discover.mjs "topic:html5-game license:mit stars:>50" [limit]
//
// Needs the GitHub CLI. Optional: PLAY_API_URL and ADMIN_ACCESS_TOKEN.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { scan } from "./scan.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const query = process.argv[2] ?? "topic:html5-game license:mit stars:>50";
const limit = Math.min(Number(process.argv[3]) || 5, 30);
const run = (command, args) =>
  execFileSync(command, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });

const found = JSON.parse(
  run("gh", [
    "api",
    "-X",
    "GET",
    "search/repositories",
    "-f",
    `q=${query}`,
    "-f",
    "sort=stars",
    "-f",
    `per_page=${limit}`,
  ]),
).items;

const report = [];
for (const repo of found) {
  if (repo.size > 100_000 || repo.archived === undefined) continue;
  const work = mkdtempSync(join(tmpdir(), "play-scan-"));
  try {
    // No hooks, submodules or LFS: cloning must not execute anything.
    run("git", [
      "-c",
      "core.hooksPath=/dev/null",
      "clone",
      "--quiet",
      "--depth",
      "1",
      "--no-recurse-submodules",
      repo.clone_url,
      work,
    ]);
    const commit = run("git", ["-C", work, "rev-parse", "HEAD"]).trim();
    const result = scan(work);
    const entry = {
      repo: repo.full_name,
      license: repo.license?.spdx_id ?? "NONE",
      stars: repo.stargazers_count,
      commit,
      status: result.status,
      report: {
        ...result,
        pushed: repo.pushed_at,
        description: repo.description ?? "",
      },
    };
    report.push(entry);
    console.log(
      `${entry.status.padEnd(16)} ${entry.repo}  ${result.findings.join("; ")}`,
    );
  } catch (error) {
    console.log(
      `scan_failed      ${repo.full_name}  ${error.message.split("\n")[0]}`,
    );
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

mkdirSync(join(root, ".cache"), { recursive: true });
writeFileSync(
  join(root, ".cache/discovery.json"),
  JSON.stringify(report, null, 1),
);

const token = process.env.ADMIN_ACCESS_TOKEN;
if (token) {
  const api = (process.env.PLAY_API_URL ?? "http://localhost:8787").replace(
    /\/$/,
    "",
  );
  let sent = 0;
  for (const entry of report) {
    const response = await fetch(`${api}/api/v1/admin/play/candidates`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(entry),
    });
    if (response.ok) sent++;
  }
  console.log(`sent ${sent} of ${report.length} to the import queue`);
}
