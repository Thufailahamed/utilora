/** Educational worksheets, puzzles and printable layouts. */
import { escapeHtml, MAX_BATCH, pad, pick, shuffle } from "./core.ts";

/* ------------------------------------------------------------------ */
/* Worksheets                                                          */
/* ------------------------------------------------------------------ */

export type WorksheetQuestion = { prompt: string; answer: string };

export function multiplicationQuestions(options: {
  tables: number[];
  questions: number;
  maxFactor: number;
  random: () => number;
}): WorksheetQuestion[] {
  if (!options.tables.length)
    throw new Error("Choose at least one times table.");
  const pool: WorksheetQuestion[] = [];
  for (const table of options.tables)
    for (let factor = 1; factor <= options.maxFactor; factor++)
      pool.push({
        prompt: `${table} × ${factor} =`,
        answer: String(table * factor),
      });
  return shuffle(pool, options.random).slice(
    0,
    Math.min(options.questions, pool.length),
  );
}

export function arithmeticQuestions(options: {
  operations: string[];
  digits: number;
  questions: number;
  allowNegative: boolean;
  random: () => number;
}): WorksheetQuestion[] {
  const operations = options.operations.filter((operation) =>
    ["+", "-", "×", "÷"].includes(operation),
  );
  if (!operations.length) throw new Error("Choose at least one operation.");
  const max = 10 ** options.digits - 1;
  const min = options.digits > 1 ? 10 ** (options.digits - 1) : 1;
  const questions: WorksheetQuestion[] = [];
  for (let index = 0; index < options.questions; index++) {
    const operation = pick(operations, options.random);
    let a = Math.floor(min + options.random() * (max - min + 1));
    let b = Math.floor(min + options.random() * (max - min + 1));
    if (operation === "-" && !options.allowNegative && b > a) [a, b] = [b, a];
    if (operation === "÷") {
      const answer = Math.floor(2 + options.random() * 12);
      b = Math.floor(2 + options.random() * 12);
      a = answer * b;
    }
    const answer =
      operation === "+"
        ? a + b
        : operation === "-"
          ? a - b
          : operation === "×"
            ? a * b
            : a / b;
    questions.push({
      prompt: `${a} ${operation} ${b} =`,
      answer: String(answer),
    });
  }
  return questions;
}

export function spellingQuestions(options: {
  words: string[];
  style: "write-twice" | "missing-letters" | "scramble" | "mix";
  random: () => number;
}): WorksheetQuestion[] {
  if (!options.words.length) throw new Error("Add some spelling words.");
  return options.words.map((word, index) => {
    const style =
      options.style === "mix"
        ? (["write-twice", "missing-letters", "scramble"] as const)[index % 3]
        : options.style;
    if (style === "write-twice")
      return {
        prompt: `${word}  ________________  ________________`,
        answer: word,
      };
    if (style === "missing-letters") {
      const positions = new Set<number>();
      const hide = Math.max(
        1,
        Math.min(word.length - 1, Math.ceil(word.length / 3)),
      );
      while (positions.size < hide)
        positions.add(Math.floor(options.random() * word.length));
      return {
        prompt: [...word]
          .map((letter, letterIndex) =>
            positions.has(letterIndex) ? "_" : letter,
          )
          .join(" "),
        answer: word,
      };
    }
    const letters = shuffle([...word], options.random);
    return { prompt: letters.join(" "), answer: word };
  });
}

export function worksheetHtml(options: {
  title: string;
  instructions: string;
  questions: WorksheetQuestion[];
  includeAnswers: boolean;
  columns: number;
  showName: boolean;
}): string {
  const cells = options.questions
    .map(
      (question) =>
        `<li><span class="prompt">${escapeHtml(question.prompt)}</span> <span class="line"></span>${options.includeAnswers ? ` <span class="answer">${escapeHtml(question.answer)}</span>` : ""}</li>`,
    )
    .join("");
  const answers = options.includeAnswers
    ? `<section class="answer-key"><h2>Answer key</h2><ol>${options.questions.map((question) => `<li>${escapeHtml(question.answer)}</li>`).join("")}</ol></section>`
    : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(options.title)}</title><style>
  body { font-family: Georgia, serif; color: #1b1d22; margin: 32px; }
  header { border-bottom: 3px double #1b1d22; padding-bottom: 12px; margin-bottom: 22px; }
  h1 { margin: 0 0 4px; font-size: 28px; }
  .name { display: flex; justify-content: space-between; font-size: 13px; margin-top: 8px; }
  ol { display: grid; grid-template-columns: repeat(${Math.max(1, Math.min(4, options.columns))}, minmax(0, 1fr)); gap: 16px 28px; padding-left: 22px; }
  li { break-inside: avoid; font-size: 15px; }
  .line { display: inline-block; min-width: 64px; border-bottom: 1px solid #555; }
  .answer { color: #0e7a5f; font-weight: 700; }
  .answer-key { margin-top: 30px; border-top: 2px solid #1b1d22; padding-top: 14px; }
  .answer-key ol { display: block; columns: 2; }
  @media print { body { margin: 12mm; } button { display: none; } }
  </style></head><body><header><h1>${escapeHtml(options.title)}</h1><p>${escapeHtml(options.instructions)}</p>${options.showName ? '<div class="name"><span>Name: ______________________________</span><span>Date: ______________</span></div>' : ""}</header><ol>${cells}</ol>${answers}</body></html>`;
}

/* ------------------------------------------------------------------ */
/* Word search                                                         */
/* ------------------------------------------------------------------ */

const DIRECTIONS: [number, number, string][] = [
  [0, 1, "right"],
  [1, 0, "down"],
  [1, 1, "down-right"],
  [-1, 1, "up-right"],
  [0, -1, "left"],
  [-1, 0, "up"],
  [-1, -1, "up-left"],
  [1, -1, "down-left"],
];

export type WordSearchResult = {
  grid: string[][];
  placements: { word: string; row: number; col: number; direction: string }[];
};

export function wordSearch(options: {
  words: string[];
  size: number;
  diagonals: boolean;
  backwards: boolean;
  random: () => number;
}): WordSearchResult {
  const words = [
    ...new Set(
      options.words.map((word) => word.toUpperCase().replace(/[^A-Z]/g, "")),
    ),
  ].filter((word) => word.length >= 3);
  if (!words.length) throw new Error("Add words with at least 3 letters.");
  if (words.length > 40) throw new Error("At most 40 words are allowed.");
  const size = options.size;
  if (size < 8 || size > 30) throw new Error("Grid size must be 8–30.");
  const longest = Math.max(...words.map((word) => word.length));
  if (longest > size)
    throw new Error(`The grid must be at least ${longest} wide.`);
  const grid: (string | null)[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => null),
  );
  const directions = DIRECTIONS.slice(0, options.diagonals ? 8 : 4).filter(
    ([, , name]) =>
      options.backwards || (!name.startsWith("up") && !name.endsWith("left")),
  );
  const placements: WordSearchResult["placements"] = [];
  for (const word of words) {
    let placed = false;
    for (let attempt = 0; attempt < 400 && !placed; attempt++) {
      const [dr, dc, name] = pick(directions, options.random) as [
        number,
        number,
        string,
      ];
      const row = Math.floor(options.random() * size);
      const col = Math.floor(options.random() * size);
      const endRow = row + dr * (word.length - 1);
      const endCol = col + dc * (word.length - 1);
      if (endRow < 0 || endRow >= size || endCol < 0 || endCol >= size)
        continue;
      let fits = true;
      for (let index = 0; index < word.length; index++) {
        const cell = grid[row + dr * index]?.[col + dc * index];
        if (cell && cell !== word[index]) {
          fits = false;
          break;
        }
      }
      if (!fits) continue;
      for (let index = 0; index < word.length; index++)
        grid[row + dr * index]![col + dc * index] = word[index] as string;
      placements.push({ word, row, col, direction: name });
      placed = true;
    }
    if (!placed)
      throw new Error(
        `Could not place "${word}" in a ${size}×${size} grid. Use a larger grid or fewer words.`,
      );
  }
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const filled = grid.map((row) =>
    row.map(
      (cell) => cell ?? (alphabet[Math.floor(options.random() * 26)] as string),
    ),
  );
  return { grid: filled, placements };
}

export function wordSearchHtml(options: {
  title: string;
  result: WordSearchResult;
  words: string[];
  showKey: boolean;
}): string {
  const { grid, placements } = options.result;
  const size = grid.length;
  const keyGrid = grid.map((row) => [...row]);
  if (options.showKey)
    for (const placement of placements) {
      const [dr, dc] = DIRECTIONS.find(
        ([, , name]) => name === placement.direction,
      )?.slice(0, 2) ?? [0, 1];
      for (let index = 0; index < placement.word.length; index++)
        keyGrid[placement.row + (dr as number) * index]![
          placement.col + (dc as number) * index
        ] = placement.word[index] as string;
    }
  const render = (cells: string[][]) =>
    cells
      .map(
        (row) =>
          `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`,
      )
      .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(options.title)}</title><style>
  body { font-family: "Trebuchet MS", sans-serif; margin: 30px; color: #1b1d22; }
  h1 { margin: 0 0 4px; }
  table { border-collapse: collapse; margin: 18px 0; }
  td { width: ${Math.max(18, Math.min(30, 420 / size))}px; height: ${Math.max(18, Math.min(30, 420 / size))}px; text-align: center; font-family: ui-monospace, monospace; font-size: 13px; }
  .words { columns: 4; column-gap: 26px; font-size: 14px; text-transform: uppercase; letter-spacing: .06em; }
  .words div { padding: 2px 0; }
  .key { margin-top: 26px; border-top: 2px solid #1b1d22; padding-top: 12px; }
  @media print { body { margin: 10mm; } }
  </style></head><body><h1>${escapeHtml(options.title)}</h1><p>Find each word in the grid. Words may run in any direction.</p><table>${render(grid)}</table><div class="words">${options.words.map((word) => `<div>${escapeHtml(word)}</div>`).join("")}</div>${options.showKey ? `<section class="key"><h2>Answer key</h2><table>${render(keyGrid)}</table></section>` : ""}</body></html>`;
}

/* ------------------------------------------------------------------ */
/* Crossword                                                           */
/* ------------------------------------------------------------------ */

type CrosswordGrid = (string | null)[][];
type CrosswordEntry = {
  number: number;
  clue: string;
  answer: string;
  direction: "across" | "down";
  row: number;
  col: number;
};

export type CrosswordResult = {
  grid: CrosswordGrid;
  entries: CrosswordEntry[];
  width: number;
  height: number;
};

function canPlace(
  grid: CrosswordGrid,
  word: string,
  row: number,
  col: number,
  direction: "across" | "down",
): number {
  const dr = direction === "down" ? 1 : 0;
  const dc = direction === "across" ? 1 : 0;
  const size = grid.length;
  const endRow = row + dr * (word.length - 1);
  const endCol = col + dc * (word.length - 1);
  if (row < 0 || col < 0 || endRow >= size || endCol >= size) return -1;
  const beforeRow = row - dr;
  const beforeCol = col - dc;
  if (
    beforeRow >= 0 &&
    beforeCol >= 0 &&
    beforeRow < size &&
    beforeCol < size &&
    grid[beforeRow]![beforeCol]
  )
    return -1;
  const afterRow = endRow + dr;
  const afterCol = endCol + dc;
  if (
    afterRow >= 0 &&
    afterCol >= 0 &&
    afterRow < size &&
    afterCol < size &&
    grid[afterRow]![afterCol]
  )
    return -1;
  let crossings = 0;
  for (let index = 0; index < word.length; index++) {
    const r = row + dr * index;
    const c = col + dc * index;
    const cell = grid[r]![c];
    if (cell) {
      if (cell !== word[index]) return -1;
      crossings++;
    } else {
      // Perpendicular neighbours must be empty for non-crossing cells.
      const neighbours =
        direction === "across"
          ? [
              [r - 1, c],
              [r + 1, c],
            ]
          : [
              [r, c - 1],
              [r, c + 1],
            ];
      for (const [nr, nc] of neighbours)
        if (nr! >= 0 && nc! >= 0 && nr! < size && nc! < size && grid[nr!]![nc!])
          return -1;
    }
  }
  return crossings;
}

export function crossword(options: {
  words: { answer: string; clue: string }[];
  size: number;
  random: () => number;
}): CrosswordResult {
  const unique = new Map<string, string>();
  for (const item of options.words) {
    const answer = item.answer.toUpperCase().replace(/[^A-Z]/g, "");
    if (answer.length < 3) continue;
    if (!unique.has(answer))
      unique.set(answer, item.clue || "No clue provided");
  }
  const entries = [...unique.entries()].map(([answer, clue]) => ({
    answer,
    clue,
  }));
  if (entries.length < 2) throw new Error("Add at least two words with clues.");
  if (entries.length > 30)
    throw new Error("At most 30 crossword words are allowed.");
  const size = options.size;
  if (size < 9 || size > 31) throw new Error("Crossword size must be 9–31.");
  entries.sort((a, b) => b.answer.length - a.answer.length);

  type Placed = {
    answer: string;
    clue: string;
    row: number;
    col: number;
    direction: "across" | "down";
  };
  type Attempt = { grid: CrosswordGrid; placed: Placed[]; unplaced: string[] };

  const build = (order: { answer: string; clue: string }[]): Attempt => {
    const grid: CrosswordGrid = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => null),
    );
    const first = order[0] as { answer: string; clue: string };
    const centerRow = Math.floor(size / 2);
    const centerCol = Math.floor((size - first.answer.length) / 2);
    for (let index = 0; index < first.answer.length; index++)
      grid[centerRow]![centerCol + index] = first.answer[index] as string;
    const placed: Placed[] = [
      { ...first, row: centerRow, col: centerCol, direction: "across" },
    ];
    const unplaced: string[] = [];
    for (const entry of order.slice(1)) {
      let best: {
        row: number;
        col: number;
        direction: "across" | "down";
        score: number;
      } | null = null;
      for (let row = 0; row < size; row++) {
        for (let col = 0; col < size; col++) {
          for (const direction of ["across", "down"] as const) {
            const score = canPlace(grid, entry.answer, row, col, direction);
            if (score <= 0) continue;
            if (
              !best ||
              score > best.score ||
              (score === best.score && options.random() > 0.5)
            )
              best = { row, col, direction, score };
          }
        }
      }
      if (!best) {
        unplaced.push(entry.answer);
        continue;
      }
      const dr = best.direction === "down" ? 1 : 0;
      const dc = best.direction === "across" ? 1 : 0;
      for (let index = 0; index < entry.answer.length; index++)
        grid[best.row + dr * index]![best.col + dc * index] = entry.answer[
          index
        ] as string;
      placed.push({
        ...entry,
        row: best.row,
        col: best.col,
        direction: best.direction,
      });
    }
    return { grid, placed, unplaced };
  };

  let best = build(entries);
  // Greedy placement is order-sensitive. Retry with shuffled tails before
  // giving up, keeping the attempt that placed the most words.
  for (let attempt = 0; attempt < 12 && best.unplaced.length; attempt++) {
    const candidate = build([
      entries[0] as { answer: string; clue: string },
      ...shuffle(entries.slice(1), options.random),
    ]);
    if (candidate.unplaced.length < best.unplaced.length) best = candidate;
  }
  if (best.unplaced.length)
    throw new Error(
      `Could not interlock: ${best.unplaced.join(", ")}. Remove some words or increase the grid size.`,
    );

  // Trim to the bounding box.
  let minRow = size,
    maxRow = -1,
    minCol = size,
    maxCol = -1;
  for (let row = 0; row < size; row++)
    for (let col = 0; col < size; col++)
      if (best.grid[row]![col]) {
        minRow = Math.min(minRow, row);
        maxRow = Math.max(maxRow, row);
        minCol = Math.min(minCol, col);
        maxCol = Math.max(maxCol, col);
      }
  const trimmed = best.grid
    .slice(minRow, maxRow + 1)
    .map((row) => row.slice(minCol, maxCol + 1));
  const shifted = best.placed.map((entry) => ({
    ...entry,
    row: entry.row - minRow,
    col: entry.col - minCol,
  }));
  const numbered: CrosswordEntry[] = [];
  let number = 0;
  const starts = new Map<string, number>();
  for (let row = 0; row < trimmed.length; row++)
    for (let col = 0; col < trimmed[row]!.length; col++) {
      if (!trimmed[row]![col]) continue;
      const across =
        (col === 0 || !trimmed[row]![col - 1]) &&
        Boolean(trimmed[row]![col + 1]);
      const down =
        (row === 0 || !trimmed[row - 1]![col]) &&
        Boolean(trimmed[row + 1]?.[col]);
      if (across || down) {
        number++;
        if (across) starts.set(`${row}:${col}:across`, number);
        if (down) starts.set(`${row}:${col}:down`, number);
      }
    }
  for (const entry of shifted) {
    const entryNumber =
      starts.get(`${entry.row}:${entry.col}:${entry.direction}`) ?? ++number;
    numbered.push({
      number: entryNumber,
      clue: entry.clue,
      answer: entry.answer,
      direction: entry.direction,
      row: entry.row,
      col: entry.col,
    });
  }
  numbered.sort(
    (a, b) => a.number - b.number || (a.direction === "across" ? -1 : 1),
  );
  return {
    grid: trimmed,
    entries: numbered,
    width: trimmed[0]?.length ?? 0,
    height: trimmed.length,
  };
}

export function crosswordHtml(
  result: CrosswordResult,
  showKey: boolean,
): string {
  const across = result.entries.filter((entry) => entry.direction === "across");
  const down = result.entries.filter((entry) => entry.direction === "down");
  const numbers = new Map<string, number>();
  for (const entry of result.entries)
    numbers.set(`${entry.row}:${entry.col}`, entry.number);
  const cells = result.grid
    .map(
      (row, rowIndex) =>
        `<tr>${row
          .map((cell, colIndex) => {
            if (!cell) return '<td class="block"></td>';
            const number = numbers.get(`${rowIndex}:${colIndex}`);
            return `<td>${number ? `<span class="num">${number}</span>` : ""}<span class="letter">${showKey ? escapeHtml(cell) : ""}</span></td>`;
          })
          .join("")}</tr>`,
    )
    .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Crossword</title><style>
  body { font-family: Georgia, serif; margin: 30px; }
  table { border-collapse: collapse; margin-bottom: 24px; }
  td { width: 34px; height: 34px; border: 1px solid #333; position: relative; text-align: center; vertical-align: middle; }
  td.block { background: #1b1d22; border-color: #1b1d22; }
  .num { position: absolute; top: 1px; left: 2px; font-size: 8px; }
  .letter { font-size: 17px; text-transform: uppercase; }
  .clues { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
  ol { padding-left: 20px; } li { margin: 4px 0; }
  @media print { body { margin: 10mm; } }
  </style></head><body><h1>Crossword${showKey ? " — answer key" : ""}</h1><table>${cells}</table><div class="clues"><div><h2>Across</h2><ol>${across.map((entry) => `<li value="${entry.number}">${escapeHtml(entry.clue)}${showKey ? ` <strong>(${escapeHtml(entry.answer)})</strong>` : ""}</li>`).join("")}</ol></div><div><h2>Down</h2><ol>${down.map((entry) => `<li value="${entry.number}">${escapeHtml(entry.clue)}${showKey ? ` <strong>(${escapeHtml(entry.answer)})</strong>` : ""}</li>`).join("")}</ol></div></div></body></html>`;
}

/* ------------------------------------------------------------------ */
/* Sudoku                                                              */
/* ------------------------------------------------------------------ */

function solvedSudoku(random: () => number): number[][] {
  const base = Array.from({ length: 9 }, (_, row) =>
    Array.from(
      { length: 9 },
      (_, col) => (row * 3 + Math.floor(row / 3) + col) % 9,
    ),
  );
  const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], random);
  const bandOrder = shuffle([0, 1, 2], random);
  const stackOrder = shuffle([0, 1, 2], random);
  const rows: number[] = [];
  const cols: number[] = [];
  for (const band of bandOrder)
    for (const offset of shuffle([0, 1, 2], random))
      rows.push(band * 3 + offset);
  for (const stack of stackOrder)
    for (const offset of shuffle([0, 1, 2], random))
      cols.push(stack * 3 + offset);
  return rows.map((row) =>
    cols.map((col) => digits[base[row]![col] as number] as number),
  );
}

function countSolutions(grid: number[][], limit = 2): number {
  const rows = Array.from({ length: 9 }, () => new Set<number>());
  const cols = Array.from({ length: 9 }, () => new Set<number>());
  const boxes = Array.from({ length: 9 }, () => new Set<number>());
  for (let row = 0; row < 9; row++)
    for (let col = 0; col < 9; col++) {
      const value = grid[row]![col];
      if (!value) continue;
      rows[row]!.add(value);
      cols[col]!.add(value);
      boxes[Math.floor(row / 3) * 3 + Math.floor(col / 3)]!.add(value);
    }
  let count = 0;
  const solve = (): void => {
    if (count >= limit) return;
    let bestRow = -1,
      bestCol = -1,
      bestOptions: number[] = [];
    for (let row = 0; row < 9; row++)
      for (let col = 0; col < 9; col++) {
        if (grid[row]![col]) continue;
        const box = boxes[Math.floor(row / 3) * 3 + Math.floor(col / 3)]!;
        const options: number[] = [];
        for (let value = 1; value <= 9; value++)
          if (
            !rows[row]!.has(value) &&
            !cols[col]!.has(value) &&
            !box.has(value)
          )
            options.push(value);
        if (!options.length) return;
        if (bestRow < 0 || options.length < bestOptions.length) {
          bestRow = row;
          bestCol = col;
          bestOptions = options;
          if (options.length === 1) break;
        }
      }
    if (bestRow < 0) {
      count++;
      return;
    }
    const boxIndex = Math.floor(bestRow / 3) * 3 + Math.floor(bestCol / 3);
    for (const value of bestOptions) {
      grid[bestRow]![bestCol] = value;
      rows[bestRow]!.add(value);
      cols[bestCol]!.add(value);
      boxes[boxIndex]!.add(value);
      solve();
      rows[bestRow]!.delete(value);
      cols[bestCol]!.delete(value);
      boxes[boxIndex]!.delete(value);
      grid[bestRow]![bestCol] = 0;
      if (count >= limit) return;
    }
  };
  solve();
  return count;
}

export type SudokuResult = {
  puzzle: number[][];
  solution: number[][];
  givens: number;
  difficulty: string;
};

export function sudoku(options: {
  difficulty: "easy" | "medium" | "hard" | "expert";
  random: () => number;
}): SudokuResult {
  const solution = solvedSudoku(options.random);
  const puzzle = solution.map((row) => [...row]);
  const targetRemovals = { easy: 36, medium: 45, hard: 52, expert: 56 }[
    options.difficulty
  ];
  let removed = 0;
  let attempts = 0;
  while (removed < targetRemovals && attempts < 300) {
    attempts++;
    const row = Math.floor(options.random() * 9);
    const col = Math.floor(options.random() * 9);
    if (!puzzle[row]![col]) continue;
    const mirrorRow = 8 - row;
    const mirrorCol = 8 - col;
    const saved = [
      puzzle[row]![col],
      puzzle[mirrorRow]![mirrorCol],
    ] as number[];
    puzzle[row]![col] = 0;
    puzzle[mirrorRow]![mirrorCol] = 0;
    const removedNow = row === mirrorRow && col === mirrorCol ? 1 : 2;
    if (countSolutions(puzzle.map((line) => [...line])) !== 1) {
      puzzle[row]![col] = saved[0] as number;
      puzzle[mirrorRow]![mirrorCol] = saved[1] as number;
    } else removed += removedNow;
  }
  const givens = puzzle.flat().filter(Boolean).length;
  return { puzzle, solution, givens, difficulty: options.difficulty };
}

export function sudokuText(grid: number[][]): string {
  return grid
    .map((row, index) => {
      const line = row
        .map(
          (value, col) =>
            `${value || "."}${col === 2 || col === 5 ? " |" : ""}`,
        )
        .join(" ");
      return `${line}${index === 2 || index === 5 ? "\n------+-------+------" : ""}`;
    })
    .join("\n");
}

export function sudokuHtml(
  result: SudokuResult,
  showSolution: boolean,
): string {
  const render = (grid: number[][]) =>
    `<table>${grid
      .map(
        (row, rowIndex) =>
          `<tr>${row
            .map(
              (value, colIndex) =>
                `<td class="${colIndex === 2 || colIndex === 5 ? "edge" : ""} ${rowIndex === 2 || rowIndex === 5 ? "band" : ""}">${value || ""}</td>`,
            )
            .join("")}</tr>`,
      )
      .join("")}</table>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Sudoku ${escapeHtml(result.difficulty)}</title><style>
  body { font-family: system-ui, sans-serif; margin: 30px; }
  table { border-collapse: collapse; margin: 14px 0 28px; }
  td { width: 42px; height: 42px; border: 1px solid #999; text-align: center; font-size: 20px; }
  td.edge { border-right: 3px solid #111; } td.band { border-bottom: 3px solid #111; }
  table { border: 3px solid #111; }
  h1 { margin-bottom: 2px; }
  @media print { body { margin: 10mm; } }
  </style></head><body><h1>Sudoku</h1><p>Difficulty: ${escapeHtml(result.difficulty)} · ${result.givens} givens</p>${render(result.puzzle)}${showSolution ? `<h2>Solution</h2>${render(result.solution)}` : ""}</body></html>`;
}

/* ------------------------------------------------------------------ */
/* Flashcards, timetable, study plan, checklist                        */
/* ------------------------------------------------------------------ */

export function flashcardsHtml(options: {
  title: string;
  cards: { front: string; back: string }[];
}): string {
  const cards = options.cards
    .map(
      (card, index) =>
        `<div class="card"><span class="index">${index + 1}</span><div class="front">${escapeHtml(card.front)}</div><div class="back">${escapeHtml(card.back)}</div></div>`,
    )
    .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(options.title)}</title><style>
  body { font-family: system-ui, sans-serif; margin: 28px; }
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
  .card { border: 2px dashed #555; border-radius: 12px; padding: 16px; min-height: 110px; position: relative; page-break-inside: avoid; }
  .index { position: absolute; top: 8px; right: 12px; font-size: 11px; color: #777; }
  .front { font-weight: 700; margin-bottom: 8px; }
  .back { border-top: 1px solid #ddd; padding-top: 8px; color: #0e7a5f; }
  @media print { body { margin: 10mm; } .card { break-inside: avoid; } }
  </style></head><body><h1>${escapeHtml(options.title)}</h1><div class="grid">${cards}</div></body></html>`;
}

export function timetableHtml(options: {
  title: string;
  days: string[];
  periods: string[];
  rows: (string | null)[][];
}): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(options.title)}</title><style>
  body { font-family: system-ui, sans-serif; margin: 28px; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid #bbb; padding: 10px; text-align: center; }
  th { background: #f1f2f4; }
  td { height: 44px; }
  @media print { body { margin: 10mm; } }
  </style></head><body><h1>${escapeHtml(options.title)}</h1><table><thead><tr><th>Period</th>${options.days.map((day) => `<th>${escapeHtml(day)}</th>`).join("")}</tr></thead><tbody>${options.rows.map((row, index) => `<tr><th>${escapeHtml(options.periods[index] ?? `P${index + 1}`)}</th>${row.map((cell) => `<td>${escapeHtml(cell ?? "")}</td>`).join("")}</tr>`).join("")}</tbody></table></body></html>`;
}

export function studySchedule(options: {
  subjects: { subject: string; hours: number }[];
  startDate: string;
  examDate: string;
  hoursPerDay: number;
}): {
  rows: { date: string; subject: string; hours: number }[];
  remainingHours: number;
  daysAvailable: number;
} {
  if (!options.subjects.length) throw new Error("Add at least one subject.");
  if (options.hoursPerDay <= 0 || options.hoursPerDay > 16)
    throw new Error("Study hours per day must be 0–16.");
  const start = new Date(options.startDate);
  const exam = new Date(options.examDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(exam.getTime()))
    throw new Error("Start and exam dates must be valid.");
  if (exam <= start)
    throw new Error("The exam date must be after the start date.");
  const days: string[] = [];
  const cursor = new Date(start);
  while (cursor < exam && days.length < 366) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  const queue = options.subjects.flatMap((item) => {
    const rows: { subject: string; hours: number }[] = [];
    let left = item.hours;
    while (left > 0.001) {
      const chunk = Math.min(1, left);
      rows.push({ subject: item.subject, hours: Number(chunk.toFixed(2)) });
      left -= chunk;
    }
    return rows;
  });
  const rows: { date: string; subject: string; hours: number }[] = [];
  let index = 0;
  for (const date of days) {
    let capacity = options.hoursPerDay;
    while (capacity > 0.001 && index < queue.length) {
      const session = queue[index] as { subject: string; hours: number };
      const hours = Math.min(capacity, session.hours);
      rows.push({
        date,
        subject: session.subject,
        hours: Number(hours.toFixed(2)),
      });
      capacity -= hours;
      session.hours -= hours;
      if (session.hours <= 0.001) index++;
    }
  }
  const remainingHours = Number(
    queue
      .slice(index)
      .reduce((sum, item) => sum + item.hours, 0)
      .toFixed(2),
  );
  return { rows, remainingHours, daysAvailable: days.length };
}

export function checklistHtml(options: {
  title: string;
  items: string[];
  columns: number;
  style: "checkbox" | "numbered";
  notes: boolean;
}): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(options.title)}</title><style>
  body { font-family: system-ui, sans-serif; margin: 30px; }
  ul { columns: ${Math.max(1, Math.min(3, options.columns))}; column-gap: 34px; padding-left: 0; list-style: none; }
  li { padding: 7px 0; break-inside: avoid; display: flex; gap: 10px; align-items: baseline; }
  .box { width: 15px; height: 15px; border: 1.5px solid #333; display: inline-block; border-radius: 3px; }
  .num { font-weight: 700; min-width: 20px; }
  .note { border-bottom: 1px dotted #aaa; flex: 1; min-height: 16px; }
  @media print { body { margin: 10mm; } }
  </style></head><body><h1>${escapeHtml(options.title)}</h1><ul>${options.items.map((item, index) => `<li>${options.style === "numbered" ? `<span class="num">${index + 1}.</span>` : '<span class="box"></span>'}<span>${escapeHtml(item)}</span>${options.notes ? '<span class="note"></span>' : ""}</li>`).join("")}</ul></body></html>`;
}

export function calendarHtml(options: {
  year: number;
  month: number;
  startDay: "sunday" | "monday";
  accent: string;
}): string {
  if (
    !Number.isInteger(options.year) ||
    options.year < 1970 ||
    options.year > 2100
  )
    throw new Error("Year must be 1970–2100.");
  if (
    !Number.isInteger(options.month) ||
    options.month < 1 ||
    options.month > 12
  )
    throw new Error("Month must be 1–12.");
  const first = new Date(Date.UTC(options.year, options.month - 1, 1));
  const days = new Date(Date.UTC(options.year, options.month, 0)).getUTCDate();
  const offset =
    (first.getUTCDay() - (options.startDay === "monday" ? 1 : 0) + 7) % 7;
  const names =
    options.startDay === "monday"
      ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const cells: string[] = [];
  for (let index = 0; index < offset; index++)
    cells.push('<td class="empty"></td>');
  for (let day = 1; day <= days; day++) {
    const isWeekend = [0, 6].includes(
      new Date(Date.UTC(options.year, options.month - 1, day)).getUTCDay(),
    );
    cells.push(`<td class="${isWeekend ? "weekend" : ""}">${day}</td>`);
  }
  while (cells.length % 7) cells.push('<td class="empty"></td>');
  const rows = Array.from(
    { length: cells.length / 7 },
    (_, index) => `<tr>${cells.slice(index * 7, index * 7 + 7).join("")}</tr>`,
  ).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Calendar ${options.year}-${pad(options.month)}</title><style>
  body { font-family: system-ui, sans-serif; margin: 30px; }
  table { border-collapse: collapse; width: 100%; max-width: 760px; }
  th, td { border: 1px solid #d5d7db; height: 54px; text-align: right; vertical-align: top; padding: 6px 8px; }
  th { text-align: center; background: ${options.accent}; color: #111; height: auto; padding: 10px; }
  td.weekend { background: #f6f7f8; } td.empty { background: #fbfbfb; }
  h1 { margin-bottom: 4px; }
  @media print { body { margin: 10mm; } }
  </style></head><body><h1>${new Date(Date.UTC(options.year, options.month - 1, 1)).toLocaleString("en-US", { month: "long", timeZone: "UTC" })} ${options.year}</h1><table><thead><tr>${names.map((name) => `<th>${name}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></body></html>`;
}

export function habitTrackerHtml(options: {
  habits: string[];
  days: number;
  startDate: string;
  columns: number;
  accent: string;
}): string {
  if (!options.habits.length) throw new Error("Add at least one habit.");
  if (options.days < 7 || options.days > 90)
    throw new Error("Days must be 7–90.");
  const start = new Date(options.startDate);
  if (Number.isNaN(start.getTime())) throw new Error("Start date is invalid.");
  const dates = Array.from({ length: options.days }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + index);
    return date;
  });
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Habit tracker</title><style>
  body { font-family: system-ui, sans-serif; margin: 28px; }
  table { border-collapse: collapse; }
  th, td { border: 1px solid #d3d5da; width: 26px; height: 26px; text-align: center; font-size: 10px; }
  th.habit { width: 180px; text-align: left; padding-left: 8px; font-size: 13px; }
  th.date { writing-mode: vertical-rl; transform: rotate(180deg); font-weight: 400; height: 58px; }
  td.mark { background: ${options.accent}; }
  @media print { body { margin: 8mm; } }
  </style></head><body><h1>Habit tracker</h1><p>${options.days} days from ${escapeHtml(options.startDate)} · ${options.habits.length} habits</p><table><thead><tr><th class="habit">Habit</th>${dates.map((date) => `<th class="date">${date.toISOString().slice(5, 10)}</th>`).join("")}</tr></thead><tbody>${options.habits.map((habit) => `<tr><th class="habit">${escapeHtml(habit)}</th>${dates.map(() => '<td class="mark"></td>').join("")}</tr>`).join("")}</tbody></table></body></html>`;
}

export function flashcardCount(count: number): number {
  if (count < 1 || count > MAX_BATCH)
    throw new Error(`Card count must be 1–${MAX_BATCH}.`);
  return count;
}
