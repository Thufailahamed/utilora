import { describe, expect, it } from "vitest";
import {
  achievements,
  apply,
  dailyPick,
  emptyProgress,
  merge,
  sanitize,
  summary,
} from "../apps/web/lib/play/progress";

const day = "2026-12-24";
const play = (slug: string, p = emptyProgress) =>
  apply(p, slug, { type: "play" }, day);

describe("play progress", () => {
  it("counts plays, wins, best score and daily boards", () => {
    let p = play("sudoku");
    p = apply(p, "sudoku", { type: "result", won: true }, day);
    p = apply(p, "sudoku", { type: "score", score: 90 }, day);
    p = apply(p, "sudoku", { type: "score", score: 40 }, day);
    p = apply(p, "sudoku", { type: "daily", diff: "easy", date: day }, day);
    p = apply(p, "sudoku", { type: "daily", diff: "easy", date: day }, day);
    expect(p.games.sudoku).toMatchObject({ plays: 1, wins: 1, best: 90 });
    expect(summary(p)).toMatchObject({ played: 1, solved: 1, days: 1, xp: 85 });
  });

  it("gives no extra experience for replaying one game", () => {
    expect(summary(play("chess", play("chess"))).xp).toBe(
      summary(play("chess")).xp,
    );
  });

  it("merges devices without double counting", () => {
    const merged = merge(play("chess"), play("chess", play("go")));
    expect(merged.games.chess!.plays).toBe(1);
    expect(Object.keys(merged.games).sort()).toEqual(["chess", "go"]);
    expect(merge(merged, merged)).toEqual(merged);
  });

  it("reshapes hostile stored data", () => {
    const p = sanitize({
      games: { __proto__: { plays: 1 }, "Bad Slug": {}, ok: { plays: "x" } },
      days: ["nope", day],
      daily: { bad: [], [day]: [1, "a:b"] },
    });
    expect(Object.keys(p.games)).toEqual(["ok"]);
    expect(p.games.ok!.plays).toBe(0);
    expect(p.days).toEqual([day]);
    expect(p.daily).toEqual({ [day]: ["a:b"] });
  });

  it("earns achievements and picks the same daily game for everyone", () => {
    const earned = achievements(play("chess"), () => "board");
    expect(earned.find((a) => a.id === "first")!.done).toBe(true);
    expect(earned.find((a) => a.id === "ten")!.done).toBe(false);
    expect(dailyPick([1, 2, 3, 4], day, "x")).toBe(
      dailyPick([1, 2, 3, 4], day, "x"),
    );
  });
});
